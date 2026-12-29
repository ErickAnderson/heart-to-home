-- Keep the managed category and its existing assignments in sync.
update public.recipe_categories set name='Appetizers' where name='Appetisers';
update public.recipes set categories=array_replace(categories,'Appetisers','Appetizers')
where 'Appetisers'=any(categories);
