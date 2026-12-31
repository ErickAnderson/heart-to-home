alter table public.profiles add column bio text not null default '' check (char_length(bio)<=200);
-- Keep account and preference fields private. Shared profiles require membership.
drop function public.book_people(uuid);
create function public.book_people(book uuid)
returns table(id uuid,name text,city text,country text,avatar_path text,bio text)
language sql stable security definer set search_path='' as $$
 select p.id,p.name,p.city,p.country,p.avatar_path,p.bio
 from public.profiles p
 where public.is_member(book) and
 (exists(select from public.cookbooks c where c.id=book and c.owner_id=p.id)
 or exists(select from public.members m where m.cookbook_id=book and m.user_id=p.id))
$$;
revoke all on function public.book_people(uuid) from public,anon;
grant execute on function public.book_people(uuid) to authenticated;

-- Permit cleanup only of one's own unreferenced avatars.
create policy avatar_remove on storage.objects for delete to authenticated using(
 bucket_id='avatars' and owner_id=auth.uid()::text and (storage.foldername(name))[1]=auth.uid()::text
 and not exists(select from public.profiles where id=auth.uid() and avatar_path=storage.objects.name)
);
