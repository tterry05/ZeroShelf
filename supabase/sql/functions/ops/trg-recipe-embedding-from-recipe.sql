create or replace function ops.trg_recipe_embedding_from_recipe()
returns trigger
language plpgsql
as $$
begin
  perform ops.enqueue_recipe_embedding_job(new.id);
  return new;
end;
$$;
