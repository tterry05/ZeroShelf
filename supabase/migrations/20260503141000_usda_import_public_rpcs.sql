create or replace function public.start_usda_import_run(
  p_source_name text,
  p_source_key text,
  p_config_json jsonb default '{}'::jsonb,
  p_initiated_by text default 'manual_cli',
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, ops
as $$
declare
  inserted_id uuid;
begin
  insert into ops.usda_import_runs (
    source_name,
    source_key,
    status,
    initiated_by,
    config_json,
    notes
  )
  values (
    coalesce(nullif(trim(p_source_name), ''), 'USDA FoodData Central'),
    coalesce(nullif(trim(p_source_key), ''), 'usda_fooddata_central'),
    'running',
    coalesce(nullif(trim(p_initiated_by), ''), 'manual_cli'),
    coalesce(p_config_json, '{}'::jsonb),
    nullif(trim(coalesce(p_notes, '')), '')
  )
  returning id into inserted_id;

  return inserted_id;
end;
$$;

create or replace function public.finish_usda_import_run(
  p_run_id uuid,
  p_status text,
  p_stats_json jsonb default '{}'::jsonb,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public, ops
as $$
begin
  update ops.usda_import_runs
  set
    status = coalesce(nullif(trim(p_status), ''), status),
    stats_json = coalesce(p_stats_json, stats_json),
    notes = coalesce(nullif(trim(coalesce(p_notes, '')), ''), notes),
    finished_at = now()
  where id = p_run_id;
end;
$$;

create or replace function public.record_usda_import_run_item(
  p_run_id uuid,
  p_query_text text,
  p_external_food_id text,
  p_food_name text default null,
  p_data_type text default null,
  p_status text default 'imported',
  p_normalized_ingredient_id uuid default null,
  p_notes text default null,
  p_payload_json jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, ops
as $$
declare
  inserted_id uuid;
begin
  insert into ops.usda_import_run_items (
    run_id,
    query_text,
    external_food_id,
    food_name,
    data_type,
    status,
    normalized_ingredient_id,
    notes,
    payload_json
  )
  values (
    p_run_id,
    coalesce(nullif(trim(p_query_text), ''), 'unknown'),
    coalesce(nullif(trim(p_external_food_id), ''), 'unknown'),
    nullif(trim(coalesce(p_food_name, '')), ''),
    nullif(trim(coalesce(p_data_type, '')), ''),
    coalesce(nullif(trim(p_status), ''), 'imported'),
    p_normalized_ingredient_id,
    nullif(trim(coalesce(p_notes, '')), ''),
    coalesce(p_payload_json, '{}'::jsonb)
  )
  on conflict (run_id, external_food_id, query_text)
  do update set
    food_name = excluded.food_name,
    data_type = excluded.data_type,
    status = excluded.status,
    normalized_ingredient_id = excluded.normalized_ingredient_id,
    notes = excluded.notes,
    payload_json = excluded.payload_json
  returning id into inserted_id;

  return inserted_id;
end;
$$;

create or replace function public.list_usda_import_runs(
  p_limit integer default 1
)
returns table (
  id uuid,
  source_name text,
  source_key text,
  status text,
  initiated_by text,
  config_json jsonb,
  stats_json jsonb,
  notes text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
security definer
set search_path = public, ops
as $$
  select
    id,
    source_name,
    source_key,
    status,
    initiated_by,
    config_json,
    stats_json,
    notes,
    started_at,
    finished_at,
    created_at,
    updated_at
  from ops.usda_import_runs
  order by started_at desc
  limit greatest(coalesce(p_limit, 1), 1);
$$;

create or replace function public.list_usda_import_run_items(
  p_run_id uuid
)
returns table (
  id uuid,
  run_id uuid,
  query_text text,
  external_food_id text,
  food_name text,
  data_type text,
  status text,
  normalized_ingredient_id uuid,
  notes text,
  payload_json jsonb,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
security definer
set search_path = public, ops
as $$
  select
    id,
    run_id,
    query_text,
    external_food_id,
    food_name,
    data_type,
    status,
    normalized_ingredient_id,
    notes,
    payload_json,
    created_at,
    updated_at
  from ops.usda_import_run_items
  where run_id = p_run_id
  order by created_at asc;
$$;

grant execute on function public.start_usda_import_run(text, text, jsonb, text, text) to service_role;
grant execute on function public.finish_usda_import_run(uuid, text, jsonb, text) to service_role;
grant execute on function public.record_usda_import_run_item(uuid, text, text, text, text, text, uuid, text, jsonb) to service_role;
grant execute on function public.list_usda_import_runs(integer) to service_role;
grant execute on function public.list_usda_import_run_items(uuid) to service_role;
