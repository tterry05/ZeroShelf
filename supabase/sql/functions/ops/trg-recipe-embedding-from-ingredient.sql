create or replace function ops.trg_recipe_embedding_from_ingredient()
returns trigger
language plpgsql
as $$
declare
  target_recipe_id uuid;
begin
  target_recipe_id := coalesce(new.recipe_id, old.recipe_id);
  perform ops.enqueue_recipe_embedding_job(target_recipe_id);
  return coalesce(new, old);
end;
$$;
