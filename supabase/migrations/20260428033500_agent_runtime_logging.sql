create table if not exists ops.agent_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  session_id text not null,
  trace_id uuid not null,
  span_id uuid not null,
  parent_span_id uuid,
  source text not null,
  event_name text not null,
  stage text not null default 'runtime',
  status text not null check (status in ('started', 'succeeded', 'failed', 'fallback', 'info')),
  screen_path text,
  action_key text,
  payload jsonb not null default '{}'::jsonb,
  error jsonb,
  fallback jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_agent_logs_owner_created
  on ops.agent_logs(owner_id, created_at desc);

create index if not exists idx_agent_logs_trace_created
  on ops.agent_logs(trace_id, created_at asc);

create table if not exists ops.runtime_issue_reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  session_id text not null,
  trace_id uuid,
  source text not null,
  issue_type text not null,
  severity text not null check (severity in ('warning', 'error', 'fatal')),
  title text not null,
  message text not null,
  screen_path text,
  payload jsonb not null default '{}'::jsonb,
  error jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_runtime_issue_reports_owner_created
  on ops.runtime_issue_reports(owner_id, created_at desc);

create index if not exists idx_runtime_issue_reports_trace_created
  on ops.runtime_issue_reports(trace_id, created_at desc);

alter table ops.agent_logs enable row level security;
alter table ops.runtime_issue_reports enable row level security;

drop policy if exists ops_agent_logs_owner_insert on ops.agent_logs;
create policy ops_agent_logs_owner_insert
on ops.agent_logs
for insert
to authenticated
with check (owner_id = auth.uid());

drop policy if exists ops_runtime_issue_reports_owner_insert on ops.runtime_issue_reports;
create policy ops_runtime_issue_reports_owner_insert
on ops.runtime_issue_reports
for insert
to authenticated
with check (owner_id = auth.uid());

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

revoke all on function public.ingest_agent_log(text, uuid, uuid, uuid, text, text, text, text, text, text, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_agent_log(text, uuid, uuid, uuid, text, text, text, text, text, text, jsonb, jsonb, jsonb) to authenticated, service_role;

revoke all on function public.report_runtime_issue(text, uuid, text, text, text, text, text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.report_runtime_issue(text, uuid, text, text, text, text, text, text, jsonb, jsonb) to authenticated, service_role;
