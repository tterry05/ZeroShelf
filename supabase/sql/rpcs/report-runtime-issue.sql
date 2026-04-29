create or replace function public.report_runtime_issue(
  p_session_id text,
  p_trace_id uuid,
  p_source text,
  p_issue_type text,
  p_severity text,
  p_title text,
  p_message text,
  p_screen_path text,
  p_payload jsonb default '{}'::jsonb,
  p_error jsonb default null
)
returns uuid
language plpgsql
security invoker
as $$
declare
  inserted_id uuid;
begin
  insert into ops.runtime_issue_reports (
    owner_id,
    session_id,
    trace_id,
    source,
    issue_type,
    severity,
    title,
    message,
    screen_path,
    payload,
    error
  )
  values (
    auth.uid(),
    p_session_id,
    p_trace_id,
    p_source,
    p_issue_type,
    p_severity,
    p_title,
    p_message,
    nullif(trim(coalesce(p_screen_path, '')), ''),
    coalesce(p_payload, '{}'::jsonb),
    p_error
  )
  returning id into inserted_id;

  return inserted_id;
end;
$$;
