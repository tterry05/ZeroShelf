create or replace function public.match_recipes(
  query_embedding vector(768),
  match_count integer default 20
)
returns table (
  recipe_id uuid,
  title text,
  source_url text,
  meal_role meal_role,
  vector_distance double precision
)
language sql
stable
as $$
  with ranked as (
    select
      r.id as recipe_id,
      r.title,
      r.source_url,
      r.meal_role,
      (r.embedding <=> query_embedding) as vector_distance
    from catalog.recipes r
    join catalog.recipe_sources s on s.id = r.source_id
    where r.embedding is not null
      and r.is_selectable = true
      and s.status = 'active'
    order by r.embedding <=> query_embedding
    limit greatest(match_count * 5, 50)
  )
  select *
  from ranked
  order by vector_distance asc
  limit match_count;
$$;
