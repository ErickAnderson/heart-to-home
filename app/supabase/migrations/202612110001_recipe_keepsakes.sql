-- Private original cards and non-destructive edited previews.
create table public.recipe_attachments (
 id uuid primary key default gen_random_uuid(),
 recipe_id uuid not null references public.recipes on delete cascade,
 author_id uuid not null default auth.uid() references public.profiles,
 name text not null check(length(name) between 1 and 240),
 mime text not null check(mime in ('application/pdf','image/png','image/jpeg','image/webp')),
 original_path text not null unique,
 edited_path text,
 page_number integer check(page_number between 1 and 1000),
 created_at timestamptz not null default now(),
 check(original_path like recipe_id::text || '/%'),
 check(edited_path is null or edited_path like recipe_id::text || '/%')
);
alter table public.recipe_attachments enable row level security;
create policy attachment_read on public.recipe_attachments for select to authenticated using(exists(select 1 from public.recipes r where r.id=recipe_id));
create policy attachment_add on public.recipe_attachments for insert to authenticated with check(author_id=auth.uid() and exists(select 1 from public.recipes r where r.id=recipe_id and r.author_id=auth.uid()));
create policy attachment_edit on public.recipe_attachments for update to authenticated using(author_id=auth.uid() and exists(select 1 from public.recipes r where r.id=recipe_id and r.author_id=auth.uid())) with check(author_id=auth.uid() and exists(select 1 from public.recipes r where r.id=recipe_id and r.author_id=auth.uid()));
create policy attachment_remove on public.recipe_attachments for delete to authenticated using(exists(select 1 from public.recipes r join public.cookbooks c on c.id=r.cookbook_id where r.id=recipe_id and (r.author_id=auth.uid() or r.status='published' and c.owner_id=auth.uid())));
create function public.attachment_recipe_access(path text, editing boolean, deleting boolean default false) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from recipes r join cookbooks c on c.id=r.cookbook_id where r.id::text=split_part(path,'/',1) and is_member(r.cookbook_id) and
 case when editing then r.author_id=auth.uid() or (deleting and r.status='published' and c.owner_id=auth.uid()) else r.status='published' or r.author_id=auth.uid() end)
$$;
revoke all on function public.attachment_recipe_access(text,boolean,boolean) from public;
grant execute on function public.attachment_recipe_access(text,boolean,boolean) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('attachments','attachments',false,10485760,array['application/pdf','image/png','image/jpeg','image/webp']);
create policy attachment_file_read on storage.objects for select to authenticated using(bucket_id='attachments' and public.attachment_recipe_access(name,false));
create policy attachment_file_add on storage.objects for insert to authenticated with check(bucket_id='attachments' and public.attachment_recipe_access(name,true));
create policy attachment_file_remove on storage.objects for delete to authenticated using(bucket_id='attachments' and public.attachment_recipe_access(name,true,true));
-- Do not allow replacing the immutable original or moving it to a different recipe.
create function public.attachment_identity() returns trigger language plpgsql set search_path=public as $$begin
 if new.recipe_id<>old.recipe_id or new.author_id<>old.author_id or new.original_path<>old.original_path or new.mime<>old.mime then raise exception 'Original attachment cannot be replaced';end if;return new;end$$;
create trigger attachment_identity before update on public.recipe_attachments for each row execute function public.attachment_identity();

alter table public.groceries add column aisle text not null default 'Other' check(aisle in ('Produce','Bakery','Dairy & eggs','Meat & seafood','Pantry','Frozen','Other'));
-- A book-level lock serializes additions and duplicate combining across family members.
create function public.merge_grocery_items(book uuid, items jsonb, combine_existing boolean default false) returns void language plpgsql security invoker set search_path=public as $$
declare item jsonb; row public.groceries; target public.groceries; ing jsonb; k text; n numeric; total numeric; targets uuid[];begin
 if not public.can_edit(book) then raise exception 'This cookbook is view only';end if;
 if jsonb_typeof(items)<>'array' or jsonb_array_length(items)>500 then raise exception 'Choose up to 500 items';end if;
 perform pg_advisory_xact_lock(hashtextextended(book::text,0));
 -- Normalize existing unchecked quantities in the same transaction before comparing them.
 for row in select * from groceries where cookbook_id=book and not checked for update loop
 ing:=row.ingredient;
 if ing is not null and coalesce(ing->>'amount','') ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$' then
 n:=(ing->>'amount')::numeric;
 if ing->>'unit' in ('kg','L') then n:=n*1000;elsif ing->>'unit'='cup' then n:=n*240;elsif ing->>'unit'='tbsp' then n:=n*15;elsif ing->>'unit'='tsp' then n:=n*5;end if;
 ing:=jsonb_set(ing,'{amount}',to_jsonb(trim(trailing '.' from trim(trailing '0' from to_char(n,'FM999999999999990.999999')))));
 if ing->>'unit'='kg' then ing:=jsonb_set(ing,'{unit}','"g"');elsif ing->>'unit' in ('L','cup','tbsp','tsp') then ing:=jsonb_set(ing,'{unit}','"ml"');end if;
 update groceries set ingredient=ing where id=row.id;
 end if;
 end loop;
 if combine_existing then
 -- Existing rows are now canonical; feed them back through the same merging path.
 select coalesce(jsonb_agg(jsonb_build_object('ingredient',coalesce(ingredient,jsonb_build_object('ingredient',text,'amount','','unit','whole','notes','')),'aisle',aisle) order by created_at),'[]'::jsonb) into items from groceries where cookbook_id=book and not checked;
 delete from groceries where cookbook_id=book and not checked;
 end if;
 for item in select value from jsonb_array_elements(items) loop
 ing:=item->'ingredient';
 if jsonb_typeof(ing)<>'object' or length(coalesce(ing->>'ingredient','')) not between 1 and 200 or length(coalesce(ing->>'notes',''))>500 or ing->>'unit' not in ('g','kg','ml','L','tsp','tbsp','cup','whole','pinch') then raise exception 'Invalid grocery ingredient';end if;
 if length(coalesce(ing->>'amount',''))>50 then raise exception 'Invalid amount';end if;
 target:=null;
 select * into target from groceries g where g.cookbook_id=book and not g.checked and lower(regexp_replace(trim(g.ingredient->>'ingredient'),'\s+',' ','g'))=lower(regexp_replace(trim(ing->>'ingredient'),'\s+',' ','g')) and lower(trim(coalesce(g.ingredient->>'notes','')))=lower(trim(coalesce(ing->>'notes',''))) and g.ingredient->>'unit'=ing->>'unit' and ((coalesce(g.ingredient->>'amount','') ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$' and coalesce(ing->>'amount','') ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$') or coalesce(g.ingredient->>'amount','')=coalesce(ing->>'amount','')) order by g.created_at limit 1 for update;
 if target.id is not null then
 if coalesce(ing->>'amount','') ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$' then total:=(target.ingredient->>'amount')::numeric+(ing->>'amount')::numeric;update groceries set ingredient=jsonb_set(ingredient,'{amount}',to_jsonb(total::text)) where id=target.id;end if;
 else
 insert into groceries(cookbook_id,author_id,text,ingredient,aisle) values(book,auth.uid(),left(ing->>'ingredient',500),ing,coalesce(item->>'aisle','Other'));
 end if;
 end loop;
end$$;
revoke all on function public.merge_grocery_items(uuid,jsonb,boolean) from public;
grant execute on function public.merge_grocery_items(uuid,jsonb,boolean) to authenticated;
