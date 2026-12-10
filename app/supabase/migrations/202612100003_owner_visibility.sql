-- INSERT ... RETURNING must see its just-created row without a stable helper lookup.
drop policy books_read on public.cookbooks;
create policy books_read on public.cookbooks for select to authenticated using(owner_id=auth.uid() or is_member(id));
