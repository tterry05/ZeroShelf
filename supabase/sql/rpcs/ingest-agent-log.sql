create or replace function public.ingest_agent_log(
  p_session_id text,
  p_trace_id uuid,
  p_span_id uuid,
  p_parent_span_id uuid,
  p_source text,
  p_event_name text,
  p_stage text,
  p_status text,
  p_screen_path text,
  p_action_key text,
  p_payload jsonb default '{}'::jsonb,
  p_error jsonb default null,
  p_fallback jsonb default null
)
returns uuid
language plpgsql
security invoker
as $$
declare
  inserted_id uuid;
begin
  insert into ops.agent_logs (
    owner_id,
    session_id,
    trace_id,
    span_id,
    parent_span_id,
    source,
    event_name,
    stage,
    status,
    screen_path,
    action_key,
    payload,
    error,
    fallback
  )
  values (
    auth.uid(),
    p_session_id,
    p_trace_id,
    p_span_id,
    p_parent_span_id,
    p_source,
    p_event_name,
    coalesce(nullif(trim(p_stage), ''), 'runtime'),
    p_status,
    nullif(trim(coalesce(p_screen_path, '')), ''),
    nullif(trim(coalesce(p_action_key, '')), ''),
    coalesce(p_payload, '{}'::jsonb),
    p_error,
    p_fallback
  )
  returning id into inserted_id;

  return inserted_id;
end;
$$;
