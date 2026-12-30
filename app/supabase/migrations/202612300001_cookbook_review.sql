-- Preserve existing recipes, tags, roles and expired invitations.
alter table public.cookbooks
 add column description text not null default '' check (char_length(description)<=200),
 add column cover_path text check (split_part(cover_path,'/',1)=id::text),
 add constraint cookbook_name_limit check (char_length(btrim(name)) between 1 and 60) not valid;
alter table public.invites alter column expires_at set default 'infinity'::timestamptz;

-- Owner can change only the role. Membership identities stay fixed.
create policy members_role on public.members for update to authenticated
 using (exists(select from public.cookbooks b where b.id=cookbook_id and b.owner_id=auth.uid() and b.owner_id<>user_id))
 with check (exists(select from public.cookbooks b where b.id=cookbook_id and b.owner_id=auth.uid() and b.owner_id<>user_id));
revoke update on public.members from authenticated;
grant update(role) on public.members to authenticated;

create or replace function public.accept_invite(invite_token uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare inv public.invites;
begin
 if auth.uid() is null then raise exception 'Sign in first.';end if;
 select * into inv from public.invites where token=invite_token and expires_at>now() for share;
 if not found then raise exception 'This invitation is no longer active. Ask the Owner for a new link.';end if;
 if not exists(select from public.cookbooks where id=inv.cookbook_id and owner_id=auth.uid()) then
  insert into public.members(cookbook_id,user_id,role) values(inv.cookbook_id,auth.uid(),inv.role) on conflict do nothing;
 end if;
 return inv.cookbook_id;
end $$;

-- Include private drafts in the destructive confirmation without disclosing them.
create function public.cookbook_delete_count(book uuid) returns bigint
language sql stable security definer set search_path='' as $$
 select count(*) from public.recipes where cookbook_id=book
 and exists(select from public.cookbooks where id=book and owner_id=auth.uid())
$$;
revoke all on function public.cookbook_delete_count(uuid) from public;
grant execute on function public.cookbook_delete_count(uuid) to authenticated;

-- A departing contributor's credit remains visible without exposing their profile.
create function public.cookbook_credits(book uuid) returns table(id uuid,name text)
language sql stable security definer set search_path='' as $$
 select p.id,p.name from public.profiles p where public.is_member(book) and exists(
 select from public.recipes r where r.author_id=p.id and r.cookbook_id=book and r.status='published')
$$;
revoke all on function public.cookbook_credits(uuid) from public;
grant execute on function public.cookbook_credits(uuid) to authenticated;

alter policy recipes_edit on public.recipes using(author_id=auth.uid() and public.can_edit(cookbook_id))
 with check(author_id=auth.uid() and public.can_edit(cookbook_id));
alter policy recipes_remove on public.recipes using(
 (author_id=auth.uid() and public.can_edit(cookbook_id)) or
 (status='published' and public.is_member(cookbook_id) and (
  exists(select from public.cookbooks where id=cookbook_id and owner_id=auth.uid())
  or exists(select from public.app_admins where user_id=auth.uid())
 )));

-- Imported originals, including their edited copies, stay private after publication.
alter table public.recipe_attachments add column private_source boolean not null default false;
alter policy attachment_read on public.recipe_attachments using(
 (not private_source or author_id=auth.uid()) and exists(select from public.recipes r where r.id=recipe_id));
create policy attachment_write_access on public.recipe_attachments as restrictive for update to authenticated
 using(exists(select from public.recipes r where r.id=recipe_id and public.can_edit(r.cookbook_id)));
create policy attachment_create_access on public.recipe_attachments as restrictive for insert to authenticated
 with check(exists(select from public.recipes r where r.id=recipe_id and public.can_edit(r.cookbook_id)));
create policy attachment_delete_access on public.recipe_attachments as restrictive for delete to authenticated
 using(exists(select from public.recipes r where r.id=recipe_id and public.can_edit(r.cookbook_id)));

create or replace function public.attachment_recipe_access(path text, editing boolean, deleting boolean default false)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.recipes r join public.cookbooks c on c.id=r.cookbook_id
 where r.id::text=split_part(path,'/',1) and public.is_member(r.cookbook_id) and
 case when editing then (r.author_id=auth.uid() and public.can_edit(r.cookbook_id))
    or (deleting and r.status='published' and c.owner_id=auth.uid())
 else r.author_id=auth.uid() or (r.status='published' and exists(
  select from public.recipe_attachments a where a.recipe_id=r.id and not a.private_source
   and path in (a.original_path,a.edited_path))) end)
$$;


-- Allow unclassified private file drafts until publication.
create or replace function public.validate_recipe_labels() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  label text;
  preferred text;
  normalized text[] := '{}';
  seen text[] := '{}';
begin
  if (coalesce(cardinality(new.categories),0) = 0 and
      not (new.status='draft' and (new.source_url ~* '^https?://' or new.import_text like '[Image review required]%' or new.import_text like '[File review required]%'))) or exists (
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

-- Canonicalize quantities on the server too, including older fractional grocery rows.
create or replace function public.canonical_grocery_ingredient(ing jsonb) returns jsonb immutable language plpgsql set search_path=public as $$
declare a text; n numeric; parts text[]; u text;begin
 if jsonb_typeof(ing) is distinct from 'object' or length(trim(coalesce(ing->>'ingredient',''))) not between 1 and 200 or length(coalesce(ing->>'notes',''))>500 or coalesce(ing->>'unit','') not in ('g','kg','ml','L','tsp','tbsp','cup','whole','pinch') then raise exception 'Invalid grocery ingredient';end if;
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
