-- A partial import must be saved before review. Publication still requires a
-- title, yield, valid categories, ingredients and instructions.
alter table public.recipes
  add column source_author text not null default '',
  alter column servings drop not null,
  drop constraint recipes_title_check,
  add constraint recipes_title_check check (length(title)<=200 and (status='draft' or length(trim(title))>0)),
  add constraint published_yield check (status='draft' or servings is not null);

-- Unclassified URL drafts may wait for review. Validate every supplied category.
create or replace function public.validate_recipe_labels() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  label text;
  preferred text;
  normalized text[] := '{}';
  seen text[] := '{}';
begin
  if (coalesce(cardinality(new.categories),0) = 0 and
      not (new.status='draft' and new.source_url ~* '^https?://')) or exists (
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
-- Keep the existing active-link and published-recipe checks.
create or replace function public.shared_recipe(link_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title',r.title,'slug',r.slug,'story',r.story,
    'ingredients',r.ingredients,'steps',r.steps,'servings',r.servings,'yield_unit',r.yield_unit,
    'minutes',r.minutes,'entry_measurements',r.entry_measurements,'source_url',r.source_url,
    'source_name',r.source_name,'source_author',r.source_author,'author',p.name,'categories',r.categories,'tags',r.tags)
  from public.recipe_links l join public.recipes r on r.id=l.recipe_id
  join public.profiles p on p.id=r.author_id where l.token=link_token and r.status='published'
$$;
