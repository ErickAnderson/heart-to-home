-- App administration is independent of cookbook ownership.
create table public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.recipe_categories (
  id bigint generated always as identity primary key,
  name text not null check (name <> '' and name = btrim(regexp_replace(name, '\s+', ' ', 'g')))
);
create unique index recipe_category_name on public.recipe_categories(lower(name));
alter table public.app_admins enable row level security;
alter table public.recipe_categories enable row level security;
revoke all on public.app_admins, public.recipe_categories from public, anon, authenticated;
grant select on public.app_admins, public.recipe_categories to authenticated;
create policy read_own_admin_status on public.app_admins for select to authenticated
  using (user_id = (select auth.uid()));
create policy read_categories on public.recipe_categories for select to authenticated using (true);

alter publication supabase_realtime add table public.recipe_categories;

insert into public.recipe_categories(name) values
  ('Breakfast'), ('Lunch'), ('Dinner'), ('Appetisers'), ('Sides'), ('Desserts'), ('Drinks');

create function public.add_recipe_category(category_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  label text := btrim(regexp_replace(category_name, '\s+', ' ', 'g'));
begin
  if not exists (select from public.app_admins where user_id = auth.uid()) then
    raise exception 'Only app admins can add categories.' using errcode = '42501';
  end if;
  if coalesce(label, '') = '' then raise exception 'Enter a category name.'; end if;
  insert into public.recipe_categories(name) values (label);
exception when unique_violation then
  raise exception 'That category already exists.';
end $$;
revoke all on function public.add_recipe_category(text) from public, anon;
grant execute on function public.add_recipe_category(text) to authenticated;

alter table public.recipes add column categories text[] not null default '{}';
-- Split only legacy labels matching the initial list. Preserve other labels verbatim.
with mapped as (
  select r.id, array_agg(t.label order by t.pos) filter (where c.id is null) as tags,
    array_agg(distinct c.id) filter (where c.id is not null) as ids
  from public.recipes r cross join lateral unnest(r.tags) with ordinality t(label,pos)
  left join public.recipe_categories c on lower(c.name) = lower(btrim(t.label))
  group by r.id
)
update public.recipes r set tags = coalesce(m.tags,'{}'),
  categories = array(select name from public.recipe_categories where id = any(m.ids) order by id)
from mapped m where r.id = m.id and m.ids is not null;

-- Run with the writer's privileges so private drafts and other families' tags
-- cannot be discovered by testing spellings. Old rows are checked on first edit.
create function public.validate_recipe_labels() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  label text;
  preferred text;
  normalized text[] := '{}';
  seen text[] := '{}';
begin
  if coalesce(cardinality(new.categories),0) = 0 or exists (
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
create trigger recipe_labels before insert or update on public.recipes
  for each row execute function public.validate_recipe_labels();

-- Keep the existing active-link and published-recipe checks.
create or replace function public.shared_recipe(link_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title',r.title,'slug',r.slug,'story',r.story,
    'ingredients',r.ingredients,'steps',r.steps,'servings',r.servings,'yield_unit',r.yield_unit,
    'minutes',r.minutes,'entry_measurements',r.entry_measurements,'source_url',r.source_url,
    'source_name',r.source_name,'author',p.name,'categories',r.categories,'tags',r.tags)
  from public.recipe_links l join public.recipes r on r.id=l.recipe_id
  join public.profiles p on p.id=r.author_id where l.token=link_token and r.status='published'
$$;
