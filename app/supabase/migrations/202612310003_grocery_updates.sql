-- Signal a change without broadcasting list contents or individual item IDs.
-- A single per-cookbook revision also covers deletes and multi-item merges.
create table public.grocery_updates(
 cookbook_id uuid primary key references public.cookbooks(id) on delete cascade,
 revision bigint not null
);
alter table public.grocery_updates enable row level security;
revoke all on public.grocery_updates from public, anon, authenticated;
grant select on public.grocery_updates to authenticated;
create policy grocery_updates_read on public.grocery_updates for select to authenticated
 using(public.is_member(cookbook_id));

create function public.signal_grocery_update() returns trigger
 language plpgsql security definer set search_path='' as $$
declare book uuid;
begin
 if tg_op='UPDATE' and old is not distinct from new then return null; end if;
 for book in select distinct id from (values (old.cookbook_id),(new.cookbook_id)) as books(id)
  where id is not null order by id
 loop
  -- A cascading cookbook deletion should not recreate its revision.
  insert into public.grocery_updates(cookbook_id,revision)
   select id,txid_current() from public.cookbooks where id=book
  on conflict(cookbook_id) do update set revision=excluded.revision
   where grocery_updates.revision<>excluded.revision;
 end loop;
 return null;
end $$;
revoke all on function public.signal_grocery_update() from public, anon, authenticated;
create trigger grocery_list_changed after insert or update or delete on public.groceries
 for each row execute function public.signal_grocery_update();
alter publication supabase_realtime add table public.grocery_updates;
