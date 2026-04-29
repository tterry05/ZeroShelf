create or replace function ops.enqueue_recipe_embedding_job(p_recipe_id uuid)
returns void
language plpgsql
as $$
declare
  request_id bigint;
begin
  insert into ops.recipe_embedding_jobs (recipe_id, status)
  values (p_recipe_id, 'queued')
  on conflict (recipe_id) do update
    set status = 'queued',
        last_error = null,
        updated_at = now();

  begin
    select net.http_post(
      url := current_setting('app.settings.recipe_embedding_edge_url', true),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.service_token', true)
      ),
      body := jsonb_build_object('recipe_id', p_recipe_id)
    )
    into request_id;
  exception
    when others then
      null;
  end;
end;
$$;
