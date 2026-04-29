create or replace function public.format_recipe_ingredient_embedding_text(p_recipe_id uuid)
returns text
language sql
stable
as $$
  select catalog.format_recipe_ingredient_embedding_text(p_recipe_id);
$$;
