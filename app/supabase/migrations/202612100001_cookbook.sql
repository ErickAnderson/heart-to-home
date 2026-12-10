create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 name text not null default 'Cook' check(length(name) between 1 and 80),
 city text not null default '' check(length(city)<=100),
 country text not null default '' check(country='' or country ~ '^[A-Z]{2}$'),
 avatar_path text, measurements text not null default 'metric' check(measurements in ('metric','us'))
);
create function public.new_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,name) values(new.id,coalesce(nullif(left(new.raw_user_meta_data->>'name',80),''),'Cook'));return new;end $$;
create trigger on_signup after insert on auth.users for each row execute function public.new_profile();
create table public.cookbooks(id uuid primary key default gen_random_uuid(),name text not null check(length(name) between 1 and 100),owner_id uuid not null references profiles,created_at timestamptz not null default now());
create table public.members(cookbook_id uuid references cookbooks on delete cascade,user_id uuid references profiles on delete cascade,role text not null default 'editor' check(role in ('editor','viewer')),primary key(cookbook_id,user_id));
create function public.is_member(book uuid) returns boolean stable language sql security definer set search_path=public as $$select exists(select 1 from cookbooks where id=book and owner_id=auth.uid()) or exists(select 1 from members where cookbook_id=book and user_id=auth.uid())$$;
create function public.can_edit(book uuid) returns boolean stable language sql security definer set search_path=public as $$select exists(select 1 from cookbooks where id=book and owner_id=auth.uid()) or exists(select 1 from members where cookbook_id=book and user_id=auth.uid() and role='editor')$$;
create table public.recipes(id uuid primary key default gen_random_uuid(),cookbook_id uuid not null references cookbooks on delete cascade,author_id uuid not null default auth.uid() references profiles,title text not null check(length(title) between 1 and 200),story text not null default '',ingredients jsonb not null default '[]' check(jsonb_typeof(ingredients)='array'),steps jsonb not null default '[]' check(jsonb_typeof(steps)='array'),servings numeric not null default 4 check(servings>0 and servings<=1000),yield_unit text not null default 'servings',minutes integer check(minutes>=0),tags text[] not null default '{}',photo_path text,source_url text not null default '',revision integer not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create function public.recipe_revision() returns trigger language plpgsql as $$begin if new.author_id<>old.author_id or new.cookbook_id<>old.cookbook_id then raise exception 'Recipe ownership cannot be changed';end if;new.revision=old.revision+1;new.updated_at=now();return new;end $$;
create trigger recipe_updated before update on recipes for each row execute function recipe_revision();
create table public.comments(id uuid primary key default gen_random_uuid(),recipe_id uuid not null references recipes on delete cascade,author_id uuid not null default auth.uid() references profiles,body text not null check(length(body) between 1 and 2000),created_at timestamptz not null default now());
create table public.favourites(user_id uuid not null default auth.uid() references profiles on delete cascade,recipe_id uuid references recipes on delete cascade,primary key(user_id,recipe_id));
create table public.groceries(id uuid primary key default gen_random_uuid(),cookbook_id uuid not null references cookbooks on delete cascade,author_id uuid not null default auth.uid() references profiles,text text not null check(length(text) between 1 and 500),checked boolean not null default false,recipe_id uuid references recipes on delete set null,created_at timestamptz not null default now());
create table public.invites(id uuid primary key default gen_random_uuid(),cookbook_id uuid not null references cookbooks on delete cascade,token uuid unique not null default gen_random_uuid(),role text not null default 'editor' check(role in ('editor','viewer')),expires_at timestamptz not null default now()+interval '7 days');
create function public.accept_invite(invite_token uuid) returns uuid language plpgsql security definer set search_path=public as $$declare inv invites;begin if auth.uid() is null then raise exception 'Sign in first';end if;select * into inv from invites where token=invite_token and expires_at>now();if not found then raise exception 'This invitation has expired or was revoked';end if;insert into members values(inv.cookbook_id,auth.uid(),inv.role) on conflict do nothing;return inv.cookbook_id;end $$;
create function public.book_people(book uuid) returns setof profiles language sql stable security definer set search_path=public as $$select p.* from profiles p where is_member(book) and (p.id in(select user_id from members where cookbook_id=book) or p.id in(select owner_id from cookbooks where id=book))$$;
alter table profiles enable row level security;alter table cookbooks enable row level security;alter table members enable row level security;alter table recipes enable row level security;alter table comments enable row level security;alter table favourites enable row level security;alter table groceries enable row level security;alter table invites enable row level security;
create policy profiles_self on profiles for select to authenticated using(id=auth.uid());
create policy profiles_edit on profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy books_read on cookbooks for select to authenticated using(is_member(id));
create policy books_create on cookbooks for insert to authenticated with check(owner_id=auth.uid());
create policy books_update on cookbooks for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy books_delete on cookbooks for delete to authenticated using(owner_id=auth.uid());
create policy members_read on members for select to authenticated using(is_member(cookbook_id));
create policy members_remove on members for delete to authenticated using(user_id=auth.uid() or exists(select 1 from cookbooks where id=cookbook_id and owner_id=auth.uid()));
create policy recipes_read on recipes for select to authenticated using(is_member(cookbook_id));
create policy recipes_add on recipes for insert to authenticated with check(can_edit(cookbook_id) and author_id=auth.uid());
create policy recipes_edit on recipes for update to authenticated using(can_edit(cookbook_id)) with check(can_edit(cookbook_id));
create policy recipes_remove on recipes for delete to authenticated using(can_edit(cookbook_id));
create policy comments_read on comments for select to authenticated using(exists(select 1 from recipes where id=recipe_id));
create policy comments_add on comments for insert to authenticated with check(author_id=auth.uid() and exists(select 1 from recipes where id=recipe_id));
create policy comments_remove on comments for delete to authenticated using(author_id=auth.uid());
create policy favourites_own on favourites for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and exists(select 1 from recipes where id=recipe_id));
create policy groceries_read on groceries for select to authenticated using(is_member(cookbook_id));
create policy groceries_add on groceries for insert to authenticated with check(can_edit(cookbook_id) and author_id=auth.uid());
create policy groceries_edit on groceries for update to authenticated using(can_edit(cookbook_id)) with check(can_edit(cookbook_id));
create policy groceries_remove on groceries for delete to authenticated using(can_edit(cookbook_id));
create policy invites_owner on invites for all to authenticated using(exists(select 1 from cookbooks where id=cookbook_id and owner_id=auth.uid())) with check(exists(select 1 from cookbooks where id=cookbook_id and owner_id=auth.uid()));
-- Private photos are stored under cookbook UUID/filename; avatars under user UUID/filename.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('recipes','recipes',false,5242880,array['image/jpeg','image/png','image/webp']),('avatars','avatars',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy recipe_photo_read on storage.objects for select to authenticated using(bucket_id='recipes' and is_member((storage.foldername(name))[1]::uuid));
create policy recipe_photo_add on storage.objects for insert to authenticated with check(bucket_id='recipes' and can_edit((storage.foldername(name))[1]::uuid));
create policy avatar_add on storage.objects for insert to authenticated with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy avatar_read on storage.objects for select to authenticated using(bucket_id='avatars' and ((storage.foldername(name))[1]=auth.uid()::text or exists(select 1 from members m where m.user_id::text=(storage.foldername(name))[1] and is_member(m.cookbook_id)) or exists(select 1 from cookbooks c where c.owner_id::text=(storage.foldername(name))[1] and is_member(c.id))));
-- Security-definer helper functions are callable only by signed-in users.
revoke execute on function is_member(uuid),can_edit(uuid),accept_invite(uuid),book_people(uuid) from public,anon;
grant execute on function is_member(uuid),can_edit(uuid),accept_invite(uuid),book_people(uuid) to authenticated;
alter table profiles drop constraint profiles_measurements_check;
alter table profiles add constraint profiles_measurements_check check(measurements in ('metric','kitchen'));
alter table profiles add column temperature text not null default 'c' check(temperature in ('c','f'));
create table public.recipe_links(id uuid primary key default gen_random_uuid(),recipe_id uuid unique not null references recipes on delete cascade,token uuid unique not null default gen_random_uuid(),created_at timestamptz not null default now());
alter table recipe_links enable row level security;
create policy links_keeper on recipe_links for all to authenticated using(exists(select 1 from recipes r join cookbooks c on c.id=r.cookbook_id where r.id=recipe_id and c.owner_id=auth.uid())) with check(exists(select 1 from recipes r join cookbooks c on c.id=r.cookbook_id where r.id=recipe_id and c.owner_id=auth.uid()));
create function public.shared_recipe(link_token uuid) returns jsonb language sql stable security definer set search_path=public as $$select jsonb_build_object('title',r.title,'story',r.story,'ingredients',r.ingredients,'steps',r.steps,'servings',r.servings,'yield_unit',r.yield_unit,'minutes',r.minutes,'source_url',r.source_url,'author',p.name) from recipe_links l join recipes r on r.id=l.recipe_id join profiles p on p.id=r.author_id where l.token=link_token$$;
grant execute on function public.shared_recipe(uuid) to anon,authenticated;
