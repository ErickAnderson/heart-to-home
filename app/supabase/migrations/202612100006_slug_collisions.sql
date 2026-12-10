-- Collision checks must also see slugs in other private cookbooks, without exposing their recipes.
alter function public.make_recipe_slug() security definer;
