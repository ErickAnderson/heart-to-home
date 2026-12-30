-- Do not expand is_member or the general recipe policy. Related policies for
-- originals, links, comments and other family data depend on those checks.
create function public.admin_published_recipes()
returns table(id uuid, title text, cookbook text, recipe jsonb)
language sql stable security definer set search_path='' as $$
 select r.id, r.title, c.name,
  jsonb_build_object('story',r.story,'ingredients',r.ingredients,'steps',r.steps,
   'minutes',r.minutes,'prep_minutes',r.prep_minutes,'cook_minutes',r.cook_minutes,
   'servings',r.servings,'yield_unit',r.yield_unit,'categories',r.categories,'tags',r.tags,
   'source_url',r.source_url,'source_name',r.source_name,'source_author',r.source_author)
 from public.recipes r join public.cookbooks c on c.id=r.cookbook_id
 where r.status='published' and exists(select from public.app_admins where user_id=auth.uid())
$$;
create function public.admin_delete_published(recipe uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 delete from public.recipes where id=recipe and status='published'
  and exists(select from public.app_admins where user_id=auth.uid());
 if not found then raise exception 'This recipe is unavailable.';end if;
end $$;
revoke all on function public.admin_published_recipes(),public.admin_delete_published(uuid) from public;
grant execute on function public.admin_published_recipes(),public.admin_delete_published(uuid) to authenticated;
