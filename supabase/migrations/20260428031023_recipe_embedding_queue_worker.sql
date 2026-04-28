create extension if not exists pg_cron;
create extension if not exists vault;

alter table ops.recipe_embedding_jobs
  add column if not exists queued_at timestamptz not null default now(),
  add column if not exists next_attempt_at timestamptz not null default now(),
  add column if not exists claimed_at timestamptz,
  add column if not exists claimed_by text,
  add column if not exists completed_at timestamptz,
  add column if not exists requires_refresh boolean not null default false,
  add column if not exists last_request_count integer,
  add column if not exists last_token_count integer,
  add column if not exists last_provider_status integer;

update ops.recipe_embedding_jobs
set
  queued_at = coalesce(queued_at, created_at, now()),
  next_attempt_at = coalesce(next_attempt_at, updated_at, now())
where queued_at is null
   or next_attempt_at is null;

create table if not exists ops.recipe_embedding_quota_windows (
  window_kind text not null check (window_kind in ('minute', 'day')),
  window_start timestamptz not null,
  request_count integer not null default 0,
  token_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (window_kind, window_start)
);

create index if not exists idx_embedding_jobs_queue
  on ops.recipe_embedding_jobs(status, next_attempt_at, updated_at)
  where status = 'queued';

create index if not exists idx_embedding_quota_windows_kind_start
  on ops.recipe_embedding_quota_windows(window_kind, window_start desc);

alter table ops.recipe_embedding_quota_windows enable row level security;

create or replace function ops.read_runtime_secret(p_setting_name text, p_vault_name text)
returns text
language plpgsql
stable
as $$
declare
  setting_value text;
  vault_value text;
begin
  setting_value := nullif(current_setting(p_setting_name, true), '');
  if setting_value is not null then
    return setting_value;
  end if;

  begin
    select decrypted_secret
      into vault_value
    from vault.decrypted_secrets
    where name = p_vault_name
    limit 1;
  exception
    when undefined_table then
      return null;
  end;

  return vault_value;
end;
$$;

create or replace function ops.get_int_setting(p_setting_name text, p_default integer)
returns integer
language plpgsql
stable
as $$
declare
  raw_value text;
begin
  raw_value := nullif(current_setting(p_setting_name, true), '');
  if raw_value is null then
    return p_default;
  end if;

  return raw_value::integer;
exception
  when invalid_text_representation then
    return p_default;
end;
$$;

create or replace function ops.enqueue_recipe_embedding_job(p_recipe_id uuid)
returns void
language plpgsql
as $$
declare
  existing_status text;
begin
  select status
    into existing_status
  from ops.recipe_embedding_jobs
  where recipe_id = p_recipe_id
  for update;

  if not found then
    insert into ops.recipe_embedding_jobs (
      recipe_id,
      status,
      queued_at,
      next_attempt_at,
      claimed_at,
      claimed_by,
      completed_at,
      requires_refresh,
      last_error
    )
    values (
      p_recipe_id,
      'queued',
      now(),
      now(),
      null,
      null,
      null,
      false,
      null
    );
    return;
  end if;

  if existing_status = 'running' then
    update ops.recipe_embedding_jobs
    set
      requires_refresh = true,
      last_error = null,
      updated_at = now()
    where recipe_id = p_recipe_id;
    return;
  end if;

  update ops.recipe_embedding_jobs
  set
    status = 'queued',
    queued_at = now(),
    next_attempt_at = now(),
    claimed_at = null,
    claimed_by = null,
    completed_at = null,
    requires_refresh = false,
    last_error = null,
    updated_at = now()
  where recipe_id = p_recipe_id;
end;
$$;

create or replace function ops.claim_next_recipe_embedding_job(p_worker_id text default null)
returns table (
  recipe_id uuid,
  attempt_count integer,
  queued_at timestamptz,
  claimed_at timestamptz
)
language plpgsql
as $$
begin
  return query
  with next_job as (
    select j.id
    from ops.recipe_embedding_jobs j
    where j.status = 'queued'
      and j.next_attempt_at <= now()
    order by j.updated_at asc
    for update skip locked
    limit 1
  ),
  claimed as (
    update ops.recipe_embedding_jobs j
    set
      status = 'running',
      claimed_at = now(),
      claimed_by = coalesce(p_worker_id, 'recipe-embedding-worker'),
      updated_at = now()
    from next_job
    where j.id = next_job.id
    returning j.recipe_id, j.attempt_count, j.queued_at, j.claimed_at
  )
  select claimed.recipe_id, claimed.attempt_count, claimed.queued_at, claimed.claimed_at
  from claimed;
end;
$$;

create or replace function ops.release_recipe_embedding_job(
  p_recipe_id uuid,
  p_error text default null,
  p_delay_seconds integer default 65
)
returns void
language plpgsql
as $$
begin
  update ops.recipe_embedding_jobs
  set
    status = 'queued',
    next_attempt_at = now() + make_interval(secs => greatest(coalesce(p_delay_seconds, 65), 1)),
    claimed_at = null,
    claimed_by = null,
    last_error = coalesce(p_error, last_error),
    updated_at = now()
  where recipe_id = p_recipe_id;
end;
$$;

create or replace function ops.finish_recipe_embedding_job(
  p_recipe_id uuid,
  p_request_count integer,
  p_token_count integer,
  p_provider_status integer default 200
)
returns void
language plpgsql
as $$
declare
  should_refresh boolean;
begin
  select requires_refresh
    into should_refresh
  from ops.recipe_embedding_jobs
  where recipe_id = p_recipe_id
  for update;

  update ops.recipe_embedding_jobs
  set
    status = case when should_refresh then 'queued' else 'completed' end,
    queued_at = case when should_refresh then now() else queued_at end,
    next_attempt_at = case when should_refresh then now() else next_attempt_at end,
    claimed_at = null,
    claimed_by = null,
    completed_at = case when should_refresh then null else now() end,
    requires_refresh = false,
    last_error = null,
    last_request_count = greatest(coalesce(p_request_count, 0), 0),
    last_token_count = greatest(coalesce(p_token_count, 0), 0),
    last_provider_status = p_provider_status,
    updated_at = now()
  where recipe_id = p_recipe_id;
end;
$$;

create or replace function ops.fail_recipe_embedding_job(
  p_recipe_id uuid,
  p_error text,
  p_provider_status integer default null
)
returns void
language plpgsql
as $$
begin
  update ops.recipe_embedding_jobs
  set
    status = 'failed',
    claimed_at = null,
    claimed_by = null,
    completed_at = null,
    last_error = p_error,
    last_provider_status = p_provider_status,
    updated_at = now()
  where recipe_id = p_recipe_id;
end;
$$;

create or replace function ops.get_recipe_embedding_payload(p_recipe_id uuid)
returns table (
  title text,
  recipe_text text,
  ingredient_text text
)
language sql
stable
as $$
  select
    r.title,
    catalog.format_recipe_embedding_text(p_recipe_id) as recipe_text,
    catalog.format_recipe_ingredient_embedding_text(p_recipe_id) as ingredient_text
  from catalog.recipes r
  where r.id = p_recipe_id;
$$;

create or replace function ops.reserve_recipe_embedding_quota(
  p_request_count integer,
  p_token_count integer,
  p_now timestamptz default now()
)
returns table (
  granted boolean,
  minute_requests_remaining integer,
  minute_tokens_remaining integer,
  day_requests_remaining integer,
  retry_after_seconds integer
)
language plpgsql
as $$
declare
  minute_window timestamptz := date_trunc('minute', coalesce(p_now, now()));
  day_window timestamptz := date_trunc('day', coalesce(p_now, now()));
  minute_request_limit integer := ops.get_int_setting('app.settings.gemini_embedding_requests_per_minute', 100);
  minute_token_limit integer := ops.get_int_setting('app.settings.gemini_embedding_tokens_per_minute', 30000);
  day_request_limit integer := ops.get_int_setting('app.settings.gemini_embedding_requests_per_day', 1000);
  current_minute_requests integer;
  current_minute_tokens integer;
  current_day_requests integer;
  next_minute_seconds integer;
  next_day_seconds integer;
begin
  perform pg_advisory_xact_lock(820431, 17);

  insert into ops.recipe_embedding_quota_windows (window_kind, window_start)
  values
    ('minute', minute_window),
    ('day', day_window)
  on conflict do nothing;

  select request_count, token_count
    into current_minute_requests, current_minute_tokens
  from ops.recipe_embedding_quota_windows
  where window_kind = 'minute'
    and window_start = minute_window
  for update;

  select request_count
    into current_day_requests
  from ops.recipe_embedding_quota_windows
  where window_kind = 'day'
    and window_start = day_window
  for update;

  next_minute_seconds := greatest(1, ceil(extract(epoch from ((minute_window + interval '1 minute') - coalesce(p_now, now()))))::integer);
  next_day_seconds := greatest(1, ceil(extract(epoch from ((day_window + interval '1 day') - coalesce(p_now, now()))))::integer);

  if current_day_requests + greatest(coalesce(p_request_count, 0), 0) > day_request_limit then
    return query
    select
      false,
      greatest(minute_request_limit - current_minute_requests, 0),
      greatest(minute_token_limit - current_minute_tokens, 0),
      greatest(day_request_limit - current_day_requests, 0),
      next_day_seconds;
    return;
  end if;

  if current_minute_requests + greatest(coalesce(p_request_count, 0), 0) > minute_request_limit
    or current_minute_tokens + greatest(coalesce(p_token_count, 0), 0) > minute_token_limit then
    return query
    select
      false,
      greatest(minute_request_limit - current_minute_requests, 0),
      greatest(minute_token_limit - current_minute_tokens, 0),
      greatest(day_request_limit - current_day_requests, 0),
      next_minute_seconds;
    return;
  end if;

  update ops.recipe_embedding_quota_windows
  set
    request_count = request_count + greatest(coalesce(p_request_count, 0), 0),
    token_count = token_count + greatest(coalesce(p_token_count, 0), 0),
    updated_at = now()
  where window_kind = 'minute'
    and window_start = minute_window;

  update ops.recipe_embedding_quota_windows
  set
    request_count = request_count + greatest(coalesce(p_request_count, 0), 0),
    token_count = token_count + greatest(coalesce(p_token_count, 0), 0),
    updated_at = now()
  where window_kind = 'day'
    and window_start = day_window;

  return query
  select
    true,
    greatest(minute_request_limit - (current_minute_requests + greatest(coalesce(p_request_count, 0), 0)), 0),
    greatest(minute_token_limit - (current_minute_tokens + greatest(coalesce(p_token_count, 0), 0)), 0),
    greatest(day_request_limit - (current_day_requests + greatest(coalesce(p_request_count, 0), 0)), 0),
    0;
end;
$$;

create or replace function ops.get_recipe_embedding_queue_stats()
returns table (
  queued_count bigint,
  running_count bigint,
  failed_count bigint,
  completed_count bigint,
  oldest_queued_at timestamptz,
  minute_requests_used integer,
  minute_tokens_used integer,
  day_requests_used integer
)
language sql
stable
as $$
  with job_counts as (
    select
      count(*) filter (where status = 'queued') as queued_count,
      count(*) filter (where status = 'running') as running_count,
      count(*) filter (where status = 'failed') as failed_count,
      count(*) filter (where status = 'completed') as completed_count,
      min(queued_at) filter (where status = 'queued') as oldest_queued_at
    from ops.recipe_embedding_jobs
  ),
  minute_usage as (
    select
      coalesce(request_count, 0) as request_count,
      coalesce(token_count, 0) as token_count
    from ops.recipe_embedding_quota_windows
    where window_kind = 'minute'
      and window_start = date_trunc('minute', now())
  ),
  day_usage as (
    select
      coalesce(request_count, 0) as request_count
    from ops.recipe_embedding_quota_windows
    where window_kind = 'day'
      and window_start = date_trunc('day', now())
  )
  select
    jc.queued_count,
    jc.running_count,
    jc.failed_count,
    jc.completed_count,
    jc.oldest_queued_at,
    coalesce(mu.request_count, 0),
    coalesce(mu.token_count, 0),
    coalesce(du.request_count, 0)
  from job_counts jc
  left join minute_usage mu on true
  left join day_usage du on true;
$$;

create or replace function ops.kick_recipe_embedding_queue_worker()
returns bigint
language plpgsql
security definer
set search_path = public, ops, vault
as $$
declare
  target_url text;
  bearer_token text;
  request_id bigint;
begin
  target_url := ops.read_runtime_secret(
    'app.settings.recipe_embedding_queue_worker_url',
    'recipe_embedding_queue_worker_url'
  );
  bearer_token := ops.read_runtime_secret(
    'app.settings.service_token',
    'service_role_key'
  );

  if target_url is null or bearer_token is null then
    raise exception 'Missing queue worker URL or service token';
  end if;

  select net.http_post(
    url := target_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || bearer_token
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 1000
  )
  into request_id;

  return request_id;
end;
$$;

create or replace function ops.schedule_recipe_embedding_queue_worker(
  p_schedule text default '* * * * *'
)
returns bigint
language plpgsql
security definer
set search_path = public, ops, cron
as $$
declare
  existing_job_id bigint;
  next_job_id bigint;
begin
  select jobid
    into existing_job_id
  from cron.job
  where jobname = 'recipe-embedding-queue-worker'
  limit 1;

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;

  select cron.schedule(
    'recipe-embedding-queue-worker',
    p_schedule,
    $job$select ops.kick_recipe_embedding_queue_worker();$job$
  )
  into next_job_id;

  return next_job_id;
end;
$$;

create or replace function public.claim_next_recipe_embedding_job(p_worker_id text default null)
returns table (
  recipe_id uuid,
  attempt_count integer,
  queued_at timestamptz,
  claimed_at timestamptz
)
language sql
as $$
  select *
  from ops.claim_next_recipe_embedding_job(p_worker_id);
$$;

create or replace function public.release_recipe_embedding_job(
  p_recipe_id uuid,
  p_error text default null,
  p_delay_seconds integer default 65
)
returns void
language sql
as $$
  select ops.release_recipe_embedding_job(p_recipe_id, p_error, p_delay_seconds);
$$;

create or replace function public.finish_recipe_embedding_job(
  p_recipe_id uuid,
  p_request_count integer,
  p_token_count integer,
  p_provider_status integer default 200
)
returns void
language sql
as $$
  select ops.finish_recipe_embedding_job(p_recipe_id, p_request_count, p_token_count, p_provider_status);
$$;

create or replace function public.fail_recipe_embedding_job(
  p_recipe_id uuid,
  p_error text,
  p_provider_status integer default null
)
returns void
language sql
as $$
  select ops.fail_recipe_embedding_job(p_recipe_id, p_error, p_provider_status);
$$;

create or replace function public.get_recipe_embedding_payload(p_recipe_id uuid)
returns table (
  title text,
  recipe_text text,
  ingredient_text text
)
language sql
as $$
  select *
  from ops.get_recipe_embedding_payload(p_recipe_id);
$$;

create or replace function public.reserve_recipe_embedding_quota(
  p_request_count integer,
  p_token_count integer,
  p_now timestamptz default now()
)
returns table (
  granted boolean,
  minute_requests_remaining integer,
  minute_tokens_remaining integer,
  day_requests_remaining integer,
  retry_after_seconds integer
)
language sql
as $$
  select *
  from ops.reserve_recipe_embedding_quota(p_request_count, p_token_count, p_now);
$$;

create or replace function public.get_recipe_embedding_queue_stats()
returns table (
  queued_count bigint,
  running_count bigint,
  failed_count bigint,
  completed_count bigint,
  oldest_queued_at timestamptz,
  minute_requests_used integer,
  minute_tokens_used integer,
  day_requests_used integer
)
language sql
as $$
  select *
  from ops.get_recipe_embedding_queue_stats();
$$;

drop trigger if exists trg_recipe_embedding_quota_windows_updated_at on ops.recipe_embedding_quota_windows;
create trigger trg_recipe_embedding_quota_windows_updated_at
before update on ops.recipe_embedding_quota_windows
for each row execute function ops.set_updated_at();

revoke all on function public.claim_next_recipe_embedding_job(text) from public, anon, authenticated;
revoke all on function public.release_recipe_embedding_job(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.finish_recipe_embedding_job(uuid, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.fail_recipe_embedding_job(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.get_recipe_embedding_payload(uuid) from public, anon, authenticated;
revoke all on function public.reserve_recipe_embedding_quota(integer, integer, timestamptz) from public, anon, authenticated;
revoke all on function public.get_recipe_embedding_queue_stats() from public, anon, authenticated;

grant execute on function public.claim_next_recipe_embedding_job(text) to service_role;
grant execute on function public.release_recipe_embedding_job(uuid, text, integer) to service_role;
grant execute on function public.finish_recipe_embedding_job(uuid, integer, integer, integer) to service_role;
grant execute on function public.fail_recipe_embedding_job(uuid, text, integer) to service_role;
grant execute on function public.get_recipe_embedding_payload(uuid) to service_role;
grant execute on function public.reserve_recipe_embedding_quota(integer, integer, timestamptz) to service_role;
grant execute on function public.get_recipe_embedding_queue_stats() to service_role;
