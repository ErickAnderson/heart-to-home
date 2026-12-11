-- Canonicalize quantities on the server too, including older fractional grocery rows.
create function public.canonical_grocery_ingredient(ing jsonb) returns jsonb immutable language plpgsql set search_path=public as $$
declare a text; n numeric; parts text[]; u text;begin
 if jsonb_typeof(ing) is distinct from 'object' or length(trim(coalesce(ing->>'ingredient',''))) not between 1 and 200 or length(coalesce(ing->>'notes',''))>500 or coalesce(ing->>'unit','') not in ('g','kg','ml','L','tsp','tbsp','cup','whole','pinch') then raise exception 'Invalid grocery ingredient';end if;
 a:=trim(coalesce(ing->>'amount',''));u:=ing->>'unit';
 if length(a)>50 then raise exception 'Invalid amount';end if;
 if a ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$' then n:=a::numeric;
 elsif a ~ '^[0-9]+/[1-9][0-9]*$' then parts:=string_to_array(a,'/');n:=parts[1]::numeric/parts[2]::numeric;
 elsif a ~ '^[0-9]+ [0-9]+/[1-9][0-9]*$' then parts:=regexp_split_to_array(a,'[ /]');n:=parts[1]::numeric+parts[2]::numeric/parts[3]::numeric;
 end if;
 if n is not null then
 n:=round(n*case u when 'kg' then 1000 when 'L' then 1000 when 'cup' then 240 when 'tbsp' then 15 when 'tsp' then 5 else 1 end,6);
 ing:=jsonb_set(ing,'{amount}',to_jsonb(n::text));ing:=jsonb_set(ing,'{unit}',to_jsonb(case when u='kg' then 'g' when u in ('L','cup','tbsp','tsp') then 'ml' else u end));end if;
 return ing-'section';end$$;
revoke all on function public.canonical_grocery_ingredient(jsonb) from public;
grant execute on function public.canonical_grocery_ingredient(jsonb) to authenticated;
create or replace function public.merge_grocery_items(book uuid, items jsonb, combine_existing boolean default false) returns void language plpgsql security invoker set search_path=public as $$
declare item jsonb; row public.groceries; target public.groceries; ing jsonb; k text; n numeric; total numeric; targets uuid[];begin
 if not public.can_edit(book) then raise exception 'This cookbook is view only';end if;
 if jsonb_typeof(items)<>'array' or jsonb_array_length(items)>500 then raise exception 'Choose up to 500 items';end if;
 perform pg_advisory_xact_lock(hashtextextended(book::text,0));
 -- Normalize existing unchecked quantities in the same transaction before comparing them.
 for row in select * from groceries where cookbook_id=book and not checked for update loop
 if row.ingredient is not null then update groceries set ingredient=public.canonical_grocery_ingredient(row.ingredient) where id=row.id;end if;
 end loop;
 if combine_existing then
 -- Existing rows are now canonical; feed them back through the same merging path.
 select coalesce(jsonb_agg(jsonb_build_object('ingredient',coalesce(ingredient,jsonb_build_object('ingredient',text,'amount','','unit','whole','notes','')),'aisle',aisle) order by created_at),'[]'::jsonb) into items from groceries where cookbook_id=book and not checked;
 delete from groceries where cookbook_id=book and not checked;
 end if;
 for item in select value from jsonb_array_elements(items) loop
 ing:=public.canonical_grocery_ingredient(item->'ingredient');
 if jsonb_typeof(ing)<>'object' or length(coalesce(ing->>'ingredient','')) not between 1 and 200 or length(coalesce(ing->>'notes',''))>500 or ing->>'unit' not in ('g','kg','ml','L','tsp','tbsp','cup','whole','pinch') then raise exception 'Invalid grocery ingredient';end if;
 if length(coalesce(ing->>'amount',''))>50 then raise exception 'Invalid amount';end if;
 target:=null;
 select * into target from groceries g where g.cookbook_id=book and not g.checked and lower(regexp_replace(trim(g.ingredient->>'ingredient'),'\s+',' ','g'))=lower(regexp_replace(trim(ing->>'ingredient'),'\s+',' ','g')) and lower(trim(coalesce(g.ingredient->>'notes','')))=lower(trim(coalesce(ing->>'notes',''))) and g.ingredient->>'unit'=ing->>'unit' and ((coalesce(g.ingredient->>'amount','') ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$' and coalesce(ing->>'amount','') ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$') or (coalesce(g.ingredient->>'amount','')='' and coalesce(ing->>'amount','')='')) order by g.created_at limit 1 for update;
 if target.id is not null then
 if coalesce(ing->>'amount','') ~ '^([0-9]+([.][0-9]+)?|[.][0-9]+)$' then total:=(target.ingredient->>'amount')::numeric+(ing->>'amount')::numeric;update groceries set ingredient=jsonb_set(ingredient,'{amount}',to_jsonb(total::text)) where id=target.id;end if;
 else
 insert into groceries(cookbook_id,author_id,text,ingredient,aisle) values(book,auth.uid(),left(ing->>'ingredient',500),ing,coalesce(item->>'aisle','Other'));
 end if;
 end loop;
end$$;
