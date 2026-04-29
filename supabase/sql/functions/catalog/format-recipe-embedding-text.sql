create or replace function catalog.format_recipe_embedding_text(p_recipe_id uuid)
returns text
language sql
stable
as $$
  with recipe_row as (
    select
      r.id,
      r.title,
      r.meal_role,
      r.cuisine_tags,
      r.dietary_tags,
      r.dish_type_tags,
      r.goal_tags,
      r.source_category,
      r.source_area
    from catalog.recipes r
    where r.id = p_recipe_id
  ),
  ingredient_row as (
    select
      ri.recipe_id,
      string_agg(
        coalesce(ni.canonical_name, ri.raw_text),
        ', ' order by ri.position
      ) as ingredient_text
    from catalog.recipe_ingredients ri
    left join catalog.normalized_ingredients ni
      on ni.id = ri.normalized_ingredient_id
    where ri.recipe_id = p_recipe_id
    group by ri.recipe_id
  )
  select concat(
    'title: ',
    rr.title,
    ' | text: ',
    concat_ws(
      ' | ',
      'meal_role: ' || rr.meal_role::text,
      'cuisines: ' || coalesce(array_to_string(rr.cuisine_tags, ', '), 'none'),
      'dietary_tags: ' || coalesce(array_to_string(rr.dietary_tags, ', '), 'none'),
      'dish_types: ' || coalesce(array_to_string(rr.dish_type_tags, ', '), 'none'),
      'goal_tags: ' || coalesce(array_to_string(rr.goal_tags, ', '), 'none'),
      'source_category: ' || coalesce(rr.source_category, 'none'),
      'source_area: ' || coalesce(rr.source_area, 'none'),
      'ingredients: ' || coalesce(ir.ingredient_text, 'none')
    )
  )
  from recipe_row rr
  left join ingredient_row ir on ir.recipe_id = rr.id;
$$;
