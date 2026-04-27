create table if not exists planner.plan_swap_suggestions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references planner.finished_plans(id) on delete cascade,
  ingredient_name text not null,
  outgoing_recipe_id uuid references catalog.recipes(id) on delete set null,
  incoming_recipe_id uuid references catalog.recipes(id) on delete set null,
  note text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_plan_swap_suggestions_plan on planner.plan_swap_suggestions(plan_id, created_at desc);

alter table planner.plan_swap_suggestions enable row level security;

create policy planner_plan_swap_suggestions_owner_read
on planner.plan_swap_suggestions
for select
to authenticated
using (
  exists (
    select 1
    from planner.finished_plans p
    where p.id = plan_id
      and p.owner_id = auth.uid()
  )
);

create policy billing_user_entitlements_owner_insert
on billing.user_entitlements
for insert
to authenticated
with check (
  owner_id = auth.uid()
  and plan = 'free'
  and free_completed_plan_count = 0
  and free_completed_plan_limit = 1
  and premium_current_period_end is null
);

create policy ops_recipe_source_reports_owner_read
on ops.recipe_source_reports
for select
to authenticated
using (owner_id = auth.uid());

grant usage on schema ops to authenticated;
grant select on ops.recipe_source_reports to authenticated;

create or replace function public.ensure_user_entitlement()
returns billing.user_entitlements
language plpgsql
security invoker
as $$
declare
  entitlement billing.user_entitlements;
begin
  insert into billing.user_entitlements (owner_id)
  values (auth.uid())
  on conflict (owner_id) do nothing;

  select *
  into entitlement
  from billing.user_entitlements
  where owner_id = auth.uid();

  return entitlement;
end;
$$;

create or replace function public.ensure_active_draft(
  p_preset_id uuid,
  p_target_recipe_count integer
)
returns uuid
language plpgsql
security invoker
as $$
declare
  draft_id uuid;
begin
  select id
  into draft_id
  from planner.plan_drafts
  where preset_id = p_preset_id
    and owner_id = auth.uid()
    and status in ('active', 'ready_for_completion')
  order by updated_at desc
  limit 1;

  if draft_id is null then
    insert into planner.plan_drafts (
      owner_id,
      preset_id,
      target_recipe_count
    )
    values (
      auth.uid(),
      p_preset_id,
      p_target_recipe_count
    )
    returning id into draft_id;
  else
    update planner.plan_drafts
    set target_recipe_count = p_target_recipe_count,
        status = 'active'
    where id = draft_id;
  end if;

  return draft_id;
end;
$$;

create or replace function public.upsert_current_preset(
  p_preset_id uuid,
  p_name text,
  p_horizon_days integer,
  p_target_recipe_count integer,
  p_eater_count integer,
  p_appetite_profile planner.appetite_profile,
  p_cuisines text[],
  p_dietary_tags text[],
  p_goal_tags text[],
  p_excluded_tags text[],
  p_max_prep_minutes integer,
  p_effort_level smallint,
  p_baseline_items text[],
  p_equipment text[]
)
returns table (preset_id uuid, draft_id uuid)
language plpgsql
security invoker
as $$
declare
  next_preset_id uuid;
begin
  if p_preset_id is null then
    insert into planner.presets (
      owner_id,
      name,
      horizon_days,
      target_recipe_count,
      eater_count,
      appetite_profile,
      cuisines,
      dietary_tags,
      goal_tags,
      excluded_tags,
      max_prep_minutes,
      effort_level
    )
    values (
      auth.uid(),
      p_name,
      p_horizon_days,
      p_target_recipe_count,
      p_eater_count,
      p_appetite_profile,
      coalesce(p_cuisines, ARRAY[]::text[]),
      coalesce(p_dietary_tags, ARRAY[]::text[]),
      coalesce(p_goal_tags, ARRAY[]::text[]),
      coalesce(p_excluded_tags, ARRAY[]::text[]),
      p_max_prep_minutes,
      p_effort_level
    )
    returning id into next_preset_id;
  else
    update planner.presets
    set name = p_name,
        horizon_days = p_horizon_days,
        target_recipe_count = p_target_recipe_count,
        eater_count = p_eater_count,
        appetite_profile = p_appetite_profile,
        cuisines = coalesce(p_cuisines, ARRAY[]::text[]),
        dietary_tags = coalesce(p_dietary_tags, ARRAY[]::text[]),
        goal_tags = coalesce(p_goal_tags, ARRAY[]::text[]),
        excluded_tags = coalesce(p_excluded_tags, ARRAY[]::text[]),
        max_prep_minutes = p_max_prep_minutes,
        effort_level = p_effort_level
    where id = p_preset_id
      and owner_id = auth.uid()
    returning id into next_preset_id;

    if next_preset_id is null then
      raise exception 'Preset not found or not owned by current user';
    end if;
  end if;

  delete from planner.preset_baseline_items
  where preset_id = next_preset_id;

  if array_length(coalesce(p_baseline_items, ARRAY[]::text[]), 1) is not null then
    insert into planner.preset_baseline_items (preset_id, item_name)
    select next_preset_id, trim(item_name)
    from unnest(p_baseline_items) as item_name
    where trim(item_name) <> '';
  end if;

  delete from planner.preset_equipment
  where preset_id = next_preset_id;

  if array_length(coalesce(p_equipment, ARRAY[]::text[]), 1) is not null then
    insert into planner.preset_equipment (preset_id, equipment_name)
    select next_preset_id, trim(equipment_name)
    from unnest(p_equipment) as equipment_name
    where trim(equipment_name) <> '';
  end if;

  select public.ensure_active_draft(next_preset_id, p_target_recipe_count) into draft_id;
  preset_id := next_preset_id;

  return next;
end;
$$;

create or replace function public.start_plan(
  p_plan_id uuid
)
returns planner.finished_plans
language plpgsql
security invoker
as $$
declare
  plan_row planner.finished_plans;
begin
  update planner.finished_plans
  set status = 'active',
      started_at = coalesce(started_at, now())
  where id = p_plan_id
    and owner_id = auth.uid()
  returning * into plan_row;

  return plan_row;
end;
$$;

create or replace function public.archive_plan(
  p_plan_id uuid
)
returns planner.finished_plans
language plpgsql
security invoker
as $$
declare
  plan_row planner.finished_plans;
begin
  update planner.finished_plans
  set status = 'archived',
      archived_at = now()
  where id = p_plan_id
    and owner_id = auth.uid()
  returning * into plan_row;

  return plan_row;
end;
$$;

create or replace function public.get_source_report_count()
returns integer
language sql
stable
security invoker
as $$
  select count(*)::integer
  from ops.recipe_source_reports
  where owner_id = auth.uid();
$$;
