-- Expose only the member profile fields already shared alongside contributions.
drop function public.book_people(uuid);
create function public.book_people(book uuid)
returns table(id uuid,name text,city text,country text,avatar_path text)
language sql stable security definer set search_path='' as $$
 select p.id,p.name,p.city,p.country,p.avatar_path
 from public.profiles p
 where public.is_member(book) and
 (exists(select from public.cookbooks c where c.id=book and c.owner_id=p.id)
 or exists(select from public.members m where m.cookbook_id=book and m.user_id=p.id))
$$;
revoke all on function public.book_people(uuid) from public,anon;
grant execute on function public.book_people(uuid) to authenticated;

-- An owner may have a historical membership row in addition to ownership.
alter policy members_remove on public.members using (
 exists(select from public.cookbooks b where b.id=cookbook_id and b.owner_id<>user_id
 and (auth.uid()=user_id or auth.uid()=b.owner_id))
);

-- A stale confirmation must not remove a renamed cookbook or extra recipes.
create function public.delete_confirmed_cookbook(book uuid, expected_name text, expected_count bigint)
returns void language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.cookbooks where id=book and owner_id=auth.uid() and name=expected_name for update;
 if not found or public.cookbook_delete_count(book) is distinct from expected_count then
  raise exception 'Check this cookbook again before deleting it.';
 end if;
 delete from public.cookbooks where id=book and owner_id=auth.uid();
 if not found then raise exception 'This cookbook is unavailable.'; end if;
end $$;
revoke all on function public.delete_confirmed_cookbook(uuid,text,bigint) from public,anon;
grant execute on function public.delete_confirmed_cookbook(uuid,text,bigint) to authenticated;

-- Clean up only the uploader's own files *after* successful record deletion.
-- The storage API checks both read and delete. Never make another person's
-- original readable to a cookbook owner after a cascade.
create function public.unused_upload(bucket text, path text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from storage.objects o where o.bucket_id=bucket and o.name=path and o.owner_id=auth.uid()::text)
 and case
  when bucket='attachments' then not exists(select from public.recipes where id::text=split_part(path,'/',1))
  when bucket='recipes' and split_part(path,'/',2)='covers' then
   not exists(select from public.cookbooks where id::text=split_part(path,'/',1))
  when bucket='recipes' and split_part(path,'/',2)='dishes' and split_part(path,'/',1)=auth.uid()::text then
   not exists(select from public.recipes r where r.photo_path=path or replace(r.photo_path,'/full.','/thumb.')=path)
  else false end
$$;
revoke all on function public.unused_upload(text,text) from public,anon;
grant execute on function public.unused_upload(text,text) to authenticated;
create policy unused_source_read on storage.objects for select to authenticated using (
 owner_id=auth.uid()::text and (bucket_id='attachments' or (bucket_id='recipes' and split_part(name,'/',2)='covers'))
 and public.unused_upload(bucket_id,name));
create policy unused_source_delete on storage.objects for delete to authenticated using (
 owner_id=auth.uid()::text and bucket_id in ('attachments','recipes') and public.unused_upload(bucket_id,name));
