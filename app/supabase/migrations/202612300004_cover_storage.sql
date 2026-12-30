-- Cover replacement must not grant access to delete recipe photos.
create policy cookbook_cover_remove on storage.objects for delete to authenticated using (
 bucket_id='recipes' and (storage.foldername(name))[2]='covers' and
 exists(select from public.cookbooks b where b.id::text=(storage.foldername(objects.name))[1] and b.owner_id=auth.uid())
);
