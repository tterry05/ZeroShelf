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
  where planner.preset_baseline_items.preset_id = next_preset_id;

  if array_length(coalesce(p_baseline_items, ARRAY[]::text[]), 1) is not null then
    insert into planner.preset_baseline_items (preset_id, item_name)
    select next_preset_id, trim(item_name)
    from unnest(p_baseline_items) as item_name
    where trim(item_name) <> '';
  end if;

  delete from planner.preset_equipment
  where planner.preset_equipment.preset_id = next_preset_id;

  if array_length(coalesce(p_equipment, ARRAY[]::text[]), 1) is not null then
    insert into planner.preset_equipment (preset_id, equipment_name)
    select next_preset_id, trim(equipment_name)
    from unnest(p_equipment) as equipment_name
    where trim(equipment_name) <> '';
  end if;

  draft_id := public.ensure_active_draft(next_preset_id, p_target_recipe_count);
  upsert_current_preset.preset_id := next_preset_id;

  return next;
end;
$$;
