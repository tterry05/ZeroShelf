alter table planner.presets
  drop constraint if exists presets_horizon_days_check;

alter table planner.presets
  add constraint presets_horizon_days_check check (horizon_days in (7, 14, 21, 28));

alter table planner.presets
  add column if not exists meal_targets jsonb not null default '{
    "breakfast": { "meals": 5, "recipes": 3 },
    "lunch": { "meals": 7, "recipes": 4 },
    "dinner": { "meals": 8, "recipes": 5 }
  }'::jsonb,
  add column if not exists household_members jsonb not null default '[
    {
      "id": "adult-1",
      "label": "Adult 1",
      "ageGroup": "adult",
      "sex": "unspecified",
      "appetiteLevel": 3,
      "targetDailyEnergyKcal": 2200
    }
  ]'::jsonb;

grant usage on schema planner to anon, authenticated, service_role;
grant usage on schema ops to anon, authenticated, service_role;
grant select, insert, update, delete on table planner.presets to authenticated, service_role;
grant select, insert, update, delete on table planner.preset_baseline_items to authenticated, service_role;
grant select, insert, update, delete on table planner.preset_equipment to authenticated, service_role;
grant insert on table ops.agent_logs to authenticated, service_role;
grant insert on table ops.runtime_issue_reports to authenticated, service_role;

drop function if exists public.upsert_current_preset(
  uuid,
  text,
  integer,
  integer,
  integer,
  appetite_profile,
  text[],
  text[],
  text[],
  text[],
  integer,
  smallint,
  text[],
  text[]
);

create or replace function public.upsert_current_preset(
  p_preset_id uuid,
  p_name text,
  p_horizon_days integer,
  p_target_recipe_count integer,
  p_eater_count integer,
  p_appetite_profile appetite_profile,
  p_meal_targets jsonb,
  p_household_members jsonb,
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
  if auth.uid() is null then
    raise exception 'Authentication required to save preset';
  end if;

  if p_preset_id is null then
    insert into planner.presets (
      owner_id,
      name,
      horizon_days,
      target_recipe_count,
      eater_count,
      appetite_profile,
      meal_targets,
      household_members,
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
      coalesce(p_meal_targets, '{}'::jsonb),
      coalesce(p_household_members, '[]'::jsonb),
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
        meal_targets = coalesce(p_meal_targets, '{}'::jsonb),
        household_members = coalesce(p_household_members, '[]'::jsonb),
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

revoke all on function public.upsert_current_preset(
  uuid,
  text,
  integer,
  integer,
  integer,
  appetite_profile,
  jsonb,
  jsonb,
  text[],
  text[],
  text[],
  text[],
  integer,
  smallint,
  text[],
  text[]
) from public, anon, authenticated;

grant execute on function public.upsert_current_preset(
  uuid,
  text,
  integer,
  integer,
  integer,
  appetite_profile,
  jsonb,
  jsonb,
  text[],
  text[],
  text[],
  text[],
  integer,
  smallint,
  text[],
  text[]
) to authenticated, service_role;
