-- Existing recipes remain published; new imports explicitly create private drafts.
alter table public.recipes add column status text not null default 'published' check(status in ('draft','published'));
alter table public.recipes add column entry_measurements text not null default 'metric' check(entry_measurements in ('metric','home'));
alter table public.recipes add column source_name text not null default '';
alter table public.recipes add column import_text text not null default '' check(length(import_text)<=100000);
alter table public.recipes add column prep_minutes integer check(prep_minutes>=0);
alter table public.recipes add column cook_minutes integer check(cook_minutes>=0);
alter table public.recipes add column slug text;
create function public.make_recipe_slug() returns trigger language plpgsql set search_path=public as $$
declare base text; candidate text; suffix integer:=1;
begin
 if tg_op='UPDATE' then new.slug=old.slug;return new;end if;
 base=left(trim(both '-' from regexp_replace(lower(translate(new.title,'áàâãäåéèêëíìîïóòôõöúùûüçñ','aaaaaaeeeeiiiiooooouuuucn')),'[^a-z0-9]+','-','g')),100);
 if base='' then base='recipe';end if;
 perform pg_advisory_xact_lock(hashtext(base));candidate=base;
 while exists(select 1 from recipes where slug=candidate) loop suffix=suffix+1;candidate=base||'-'||suffix;end loop;
 new.slug=candidate;return new;
end $$;
-- Backfill stable readable identifiers with collision protection.
do $$declare r record; base text; candidate text; suffix integer;begin
 for r in select id,title from recipes order by created_at,id loop
 base=left(trim(both '-' from regexp_replace(lower(translate(r.title,'áàâãäåéèêëíìîïóòôõöúùûüçñ','aaaaaaeeeeiiiiooooouuuucn')),'[^a-z0-9]+','-','g')),100);if base='' then base='recipe';end if;
 candidate=base;suffix=1;while exists(select 1 from recipes where slug=candidate) loop suffix=suffix+1;candidate=base||'-'||suffix;end loop;update recipes set slug=candidate where id=r.id;
 end loop;
end $$;
alter table recipes alter column slug set not null;
alter table recipes add constraint recipes_slug_unique unique(slug);
create trigger recipe_slug before insert or update on recipes for each row execute function make_recipe_slug();
create or replace function public.recipe_revision() returns trigger language plpgsql as $$begin
 if new.author_id<>old.author_id or new.cookbook_id<>old.cookbook_id then raise exception 'Recipe ownership cannot be changed';end if;
 new.revision=old.revision+1;new.updated_at=now();return new;end $$;
create function public.recipe_publish_validation() returns trigger language plpgsql as $$begin
 if new.status='published' and (length(trim(new.title))=0 or jsonb_array_length(new.ingredients)=0 or jsonb_array_length(new.steps)=0) then raise exception 'Add a title, ingredients and instructions before publishing';end if;
 return new;end $$;
create trigger recipe_publish before insert or update on recipes for each row execute function recipe_publish_validation();
-- Only the author can read a draft, update it or publish it. A cookbook keeper is its admin.
drop policy recipes_read on recipes;
create policy recipes_read on recipes for select to authenticated using(is_member(cookbook_id) and (status='published' or author_id=auth.uid()));
drop policy recipes_edit on recipes;
create policy recipes_edit on recipes for update to authenticated using(author_id=auth.uid() and is_member(cookbook_id)) with check(author_id=auth.uid() and is_member(cookbook_id));
drop policy recipes_remove on recipes;
create policy recipes_remove on recipes for delete to authenticated using(is_member(cookbook_id) and (author_id=auth.uid() or (status='published' and exists(select 1 from cookbooks where id=cookbook_id and owner_id=auth.uid()))));
-- Drafts cannot leak through public sharing, favourites or family comments.
create or replace function public.shared_recipe(link_token uuid) returns jsonb language sql stable security definer set search_path=public as $$select jsonb_build_object('title',r.title,'slug',r.slug,'story',r.story,'ingredients',r.ingredients,'steps',r.steps,'servings',r.servings,'yield_unit',r.yield_unit,'minutes',r.minutes,'entry_measurements',r.entry_measurements,'source_url',r.source_url,'source_name',r.source_name,'author',p.name) from recipe_links l join recipes r on r.id=l.recipe_id join profiles p on p.id=r.author_id where l.token=link_token and r.status='published'$$;
drop policy links_keeper on recipe_links;
create policy links_keeper on recipe_links for all to authenticated using(exists(select 1 from recipes r join cookbooks c on c.id=r.cookbook_id where r.id=recipe_id and r.status='published' and c.owner_id=auth.uid())) with check(exists(select 1 from recipes r join cookbooks c on c.id=r.cookbook_id where r.id=recipe_id and r.status='published' and c.owner_id=auth.uid()));
drop policy comments_read on comments;
create policy comments_read on comments for select to authenticated using(exists(select 1 from recipes where id=recipe_id and status='published'));
drop policy comments_add on comments;
create policy comments_add on comments for insert to authenticated with check(author_id=auth.uid() and exists(select 1 from recipes where id=recipe_id and status='published'));
