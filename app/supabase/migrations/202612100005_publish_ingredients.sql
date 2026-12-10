-- New structured rows must be usable before publishing. Private incomplete drafts remain editable.
create or replace function public.recipe_publish_validation() returns trigger language plpgsql as $$
declare item jsonb;
begin
 if new.status='published' then
 if length(trim(new.title))=0 or jsonb_array_length(new.ingredients)=0 or jsonb_array_length(new.steps)=0 then raise exception 'Add a title, ingredients and instructions before publishing';end if;
 for item in select value from jsonb_array_elements(new.ingredients) loop
  -- Legacy published recipes may still contain original text rows; the editor upgrades them on save.
  if jsonb_typeof(item)='string' then continue;end if;
  if jsonb_typeof(item)<>'object' or coalesce(length(trim(item->>'ingredient')),0)=0 or coalesce(item->>'unit','') not in ('g','kg','ml','L','tsp','tbsp','cup','whole','pinch') then raise exception 'Every ingredient needs a name and a supported unit';end if;
  if coalesce(item->>'amount','')<>'' and ((item->>'amount') !~ '^[0-9 .¼½¾⅓⅔⅛⅜⅝⅞/–-]+$' or (item->>'amount') ~ '/0($|[^0-9])') then raise exception 'Use a positive amount, decimal or fraction';end if;
 end loop;
 end if;
 return new;
end $$;
