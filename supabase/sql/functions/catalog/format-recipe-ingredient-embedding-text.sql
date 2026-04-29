create or replace function catalog.format_recipe_ingredient_embedding_text(p_recipe_id uuid)
returns text
language sql
stable
as $$
  with ingredient_row as (
    select
      string_agg(
        coalesce(ni.canonical_name, ni.display_name, ri.raw_text),
        ', ' order by ri.position
      ) as ingredient_text
    from catalog.recipe_ingredients ri
    left join catalog.normalized_ingredients ni
      on ni.id = ri.normalized_ingredient_id
    where ri.recipe_id = p_recipe_id
  )
  select coalesce(ingredient_text, 'none')
  from ingredient_row;
$$;
