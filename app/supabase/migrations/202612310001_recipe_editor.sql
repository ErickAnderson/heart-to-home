-- Existing records keep their original yield, contributor, media and time.
alter table public.recipes drop constraint published_yield,
  add column time_mode text check (time_mode in ('auto','manual','import')),
  add column original_id uuid,
  add column share_original boolean not null default false;

-- The destination is required by the existing FK. Authors can recover drafts
-- when they lose membership, but must choose a writable book to save them.
alter policy recipes_read on public.recipes using (
 (status='draft' and author_id=auth.uid()) or
 (status='published' and public.is_member(cookbook_id)));
alter policy recipes_edit on public.recipes using (
 author_id=auth.uid() and (status='draft' or public.can_edit(cookbook_id)))
 with check(author_id=auth.uid() and public.can_edit(cookbook_id));
create policy discard_private_draft on public.recipes for delete to authenticated
 using (status='draft' and author_id=auth.uid());

create or replace function public.recipe_revision() returns trigger language plpgsql set search_path='' as $$
begin
 if new.author_id<>old.author_id or (old.status='published' and
    (new.cookbook_id<>old.cookbook_id or new.status<>'published')) then
   raise exception 'Recipe ownership cannot be changed';
 end if;
 new.revision=old.revision+1;
 new.updated_at=now();
 return new;
end $$;

create or replace function public.recipe_publish_validation() returns trigger language plpgsql set search_path='' as $$
declare item jsonb; a text;
begin
 if new.status='draft' then return new; end if;
 if trim(new.title)='' or jsonb_array_length(new.ingredients)=0 or
   not exists(select from jsonb_array_elements(new.steps) s where jsonb_typeof(s)='string' and trim(s#>>'{}')<>'')
 then raise exception 'Add a title, ingredients and instructions before publishing';end if;
 for item in select value from jsonb_array_elements(new.ingredients) loop
  if jsonb_typeof(item)='string' and trim(item#>>'{}')<>'' then continue;end if;
  if jsonb_typeof(item)<>'object' or coalesce(length(trim(item->>'ingredient')),0)=0 or
     coalesce(item->>'unit','') not in ('','g','kg','ml','L','tsp','tbsp','cup','whole','pinch')
  then raise exception 'Check the ingredient name and unit';end if;
  foreach a in array string_to_array(coalesce(item->>'amount',''),'–') loop
   if a !~ '^([0-9]+(\.[0-9]+)?|\.[0-9]+|([0-9]+ +)?[0-9]+/[1-9][0-9]*|([0-9]+ *)?[¼½¾⅓⅔⅛⅜⅝⅞])$'
     or a ~ '^0*(\.0+)?$' or a ~ '^(0+ +)?0+/' then raise exception 'Use a positive amount, decimal or fraction';end if;
  end loop;
 end loop;
 return new;
end $$;

-- Change access in the same transaction as publishing. A staged original
-- always starts private. Other originals are never implicitly shared.
create function public.sync_recipe_original() returns trigger language plpgsql set search_path='' as $$
begin
 if old.original_id is distinct from new.original_id then
  update public.recipe_attachments set private_source=true
   where recipe_id=new.id and id=old.original_id and author_id=new.author_id;
 end if;
 if new.original_id is not null then
  update public.recipe_attachments set private_source=not(new.status='published' and new.share_original)
   where recipe_id=new.id and id=new.original_id and author_id=new.author_id;
  if not found then raise exception 'Original unavailable';end if;
 end if;
 return null;
end $$;
create trigger recipe_original after update of original_id,share_original,status on public.recipes
 for each row execute function public.sync_recipe_original();

-- New dish images use an author folder, independent of draft destination.
-- Keep legacy images and covers readable under the existing cookbook rules.
alter policy recipe_photo_add on storage.objects with check(bucket_id='recipes' and
 case when split_part(name,'/',2)='dishes' then split_part(name,'/',1)=auth.uid()::text
 else public.can_edit((storage.foldername(name))[1]::uuid) end);
alter policy recipe_photo_read on storage.objects using(bucket_id='recipes' and
 case when split_part(name,'/',2)='dishes' then split_part(name,'/',1)=auth.uid()::text or
  exists(select from public.recipes r where r.status='published' and r.author_id::text=split_part(objects.name,'/',1)
   and (r.photo_path=objects.name or replace(r.photo_path,'/full.','/thumb.')=objects.name))
 else public.is_member((storage.foldername(name))[1]::uuid) end);
create policy dish_photo_remove on storage.objects for delete to authenticated using(
 bucket_id='recipes' and split_part(name,'/',2)='dishes' and split_part(name,'/',1)=auth.uid()::text);

-- Draft authors can stage a replacement while recovering a draft whose
-- prior destination is no longer writable. Recipe publication still requires
-- current edit permission in the newly selected cookbook.
alter policy attachment_create_access on public.recipe_attachments with check(
 exists(select from public.recipes r where r.id=recipe_id and
 (public.can_edit(r.cookbook_id) or (private_source and r.status='draft' and r.author_id=auth.uid()))));
alter policy attachment_delete_access on public.recipe_attachments using(
 exists(select from public.recipes r where r.id=recipe_id and
 (public.can_edit(r.cookbook_id) or (r.status='draft' and r.author_id=auth.uid()))));

create or replace function public.attachment_recipe_access(path text, editing boolean, deleting boolean default false)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.recipes r join public.cookbooks c on c.id=r.cookbook_id
 where r.id::text=split_part(path,'/',1) and (public.is_member(r.cookbook_id) or (r.status='draft' and r.author_id=auth.uid())) and
 case when editing then (r.author_id=auth.uid() and (r.status='draft' or public.can_edit(r.cookbook_id)))
    or (deleting and r.status='published' and c.owner_id=auth.uid())
 else r.author_id=auth.uid() or (r.status='published' and exists(
  select from public.recipe_attachments a where a.recipe_id=r.id and not a.private_source
   and path in (a.original_path,a.edited_path))) end)
$$;


create or replace function public.validate_recipe_labels() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  label text;
  preferred text;
  normalized text[] := '{}';
  seen text[] := '{}';
begin
  if (new.status='published' and coalesce(cardinality(new.categories),0)=0) or exists (
    select from unnest(new.categories) x
    where not exists (select from public.recipe_categories c where c.name = x)
  ) then
    raise exception 'Choose at least one category from the list.';
  end if;
  new.categories := array(select name from public.recipe_categories
                          where name = any(new.categories) order by id);
  for label in select btrim(regexp_replace(t, '\s+', ' ', 'g')) from unnest(new.tags) t loop
    if label is null or label = '' or lower(label) = any(seen) then continue; end if;
    if char_length(label) > 30 then raise exception 'Each tag can have up to 30 characters.'; end if;
    if cardinality(seen) >= 10 then raise exception 'Add up to 10 tags per recipe.'; end if;
    select btrim(regexp_replace(t, '\s+', ' ', 'g')) into preferred
    from public.recipes r cross join lateral unnest(r.tags) t
    where r.cookbook_id = new.cookbook_id
      and lower(btrim(regexp_replace(t, '\s+', ' ', 'g'))) = lower(label)
    order by r.created_at, r.id limit 1;
    normalized := array_append(normalized, coalesce(preferred,label));
    seen := array_append(seen,lower(label));
  end loop;
  new.tags := normalized;
  return new;
end $$;

create or replace function public.canonical_grocery_ingredient(ing jsonb) returns jsonb immutable language plpgsql set search_path=public as $$
declare a text; n numeric; parts text[]; u text;begin
 if jsonb_typeof(ing) is distinct from 'object' or length(trim(coalesce(ing->>'ingredient',''))) not between 1 and 200 or length(coalesce(ing->>'notes',''))>500 or coalesce(ing->>'unit','') not in ('','g','kg','ml','L','tsp','tbsp','cup','whole','pinch') then raise exception 'Invalid grocery ingredient';end if;
 a:=trim(coalesce(ing->>'amount',''));u:=ing->>'unit';
 if length(a)>50 then raise exception 'Invalid amount';end if;
 if a ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$' then n:=a::numeric;
 elsif a ~ '^[0-9]+/[1-9][0-9]*$' then parts:=string_to_array(a,'/');n:=parts[1]::numeric/parts[2]::numeric;
 elsif a ~ '^[0-9]+ [0-9]+/[1-9][0-9]*$' then parts:=regexp_split_to_array(a,'[ /]');n:=parts[1]::numeric+parts[2]::numeric/parts[3]::numeric;
 end if;
 if n is not null then
 n:=round(n*case u when 'kg' then 1000 when 'L' then 1000 when 'cup' then 250 when 'tbsp' then 15 when 'tsp' then 5 else 1 end,6);
 ing:=jsonb_set(ing,'{amount}',to_jsonb(n::text));ing:=jsonb_set(ing,'{unit}',to_jsonb(case when u='kg' then 'g' when u in ('L','cup','tbsp','tsp') then 'ml' else u end));end if;
 return ing-'section';end$$;
revoke all on function public.canonical_grocery_ingredient(jsonb) from public;
grant execute on function public.canonical_grocery_ingredient(jsonb) to authenticated;

create or replace function public.merge_grocery_items(book uuid, items jsonb, combine_existing boolean default false) returns void language plpgsql security invoker set search_path=public as $$
declare item jsonb; row public.groceries; target public.groceries; ing jsonb; k text; n numeric; total numeric; targets uuid[];begin
 if not public.can_edit(book) then raise exception 'This cookbook is view only';end if;
 if jsonb_typeof(items)<>'array' or jsonb_array_length(items)>500 then raise exception 'Choose up to 500 items';end if;
 perform pg_advisory_xact_lock(hashtextextended(book::text,0));
 -- Normalize existing unchecked quantities in the same transaction before comparing them.
 for row in select * from groceries where cookbook_id=book and not checked for update loop
 if row.ingredient is not null then update groceries set ingredient=public.canonical_grocery_ingredient(row.ingredient) where id=row.id;end if;
 end loop;
 if combine_existing then
 -- Existing rows are now canonical; feed them back through the same merging path.
 select coalesce(jsonb_agg(jsonb_build_object('ingredient',coalesce(ingredient,jsonb_build_object('ingredient',text,'amount','','unit','whole','notes','')),'aisle',aisle) order by created_at),'[]'::jsonb) into items from groceries where cookbook_id=book and not checked;
 delete from groceries where cookbook_id=book and not checked;
 end if;
 for item in select value from jsonb_array_elements(items) loop
 ing:=public.canonical_grocery_ingredient(item->'ingredient');
 if jsonb_typeof(ing)<>'object' or length(coalesce(ing->>'ingredient','')) not between 1 and 200 or length(coalesce(ing->>'notes',''))>500 or ing->>'unit' not in ('','g','kg','ml','L','tsp','tbsp','cup','whole','pinch') then raise exception 'Invalid grocery ingredient';end if;
 if length(coalesce(ing->>'amount',''))>50 then raise exception 'Invalid amount';end if;
 target:=null;
 select * into target from groceries g where g.cookbook_id=book and not g.checked and lower(regexp_replace(trim(g.ingredient->>'ingredient'),'\s+',' ','g'))=lower(regexp_replace(trim(ing->>'ingredient'),'\s+',' ','g')) and lower(trim(coalesce(g.ingredient->>'notes','')))=lower(trim(coalesce(ing->>'notes',''))) and g.ingredient->>'unit'=ing->>'unit' and ((coalesce(g.ingredient->>'amount','') ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$' and coalesce(ing->>'amount','') ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$') or (coalesce(g.ingredient->>'amount','')='' and coalesce(ing->>'amount','')='')) order by g.created_at limit 1 for update;
 if target.id is not null then
 if coalesce(ing->>'amount','') ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$' then total:=(target.ingredient->>'amount')::numeric+(ing->>'amount')::numeric;update groceries set ingredient=jsonb_set(ingredient,'{amount}',to_jsonb(total::text)) where id=target.id;end if;
 else
 insert into groceries(cookbook_id,author_id,text,ingredient,aisle) values(book,auth.uid(),left(ing->>'ingredient',500),ing,coalesce(item->>'aisle','Other'));
 end if;
 end loop;
end$$;

-- Keep the original HEIC bytes even where the browser needs a JPEG preview.
alter table public.recipe_attachments drop constraint recipe_attachments_mime_check,
  add constraint recipe_attachments_mime_check check(mime in ('application/pdf','image/png','image/jpeg','image/webp','image/heic'));
update storage.buckets set allowed_mime_types=array_append(allowed_mime_types,'image/heic')
 where id='attachments' and not 'image/heic'=any(allowed_mime_types);
