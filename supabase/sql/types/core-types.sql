do $$
begin
  if not exists (select 1 from pg_type where typname = 'source_status') then
    create type source_status as enum ('active', 'review_required', 'broken', 'removed');
  end if;
  if not exists (select 1 from pg_type where typname = 'meal_role') then
    create type meal_role as enum ('lunch', 'dinner', 'either');
  end if;
  if not exists (select 1 from pg_type where typname = 'appetite_profile') then
    create type appetite_profile as enum ('low', 'normal', 'high');
  end if;
  if not exists (select 1 from pg_type where typname = 'draft_status') then
    create type draft_status as enum ('active', 'ready_for_completion', 'completed', 'archived');
  end if;
  if not exists (select 1 from pg_type where typname = 'completion_status') then
    create type completion_status as enum ('queued', 'running', 'completed', 'failed', 'blocked_by_paywall', 'needs_repair');
  end if;
  if not exists (select 1 from pg_type where typname = 'plan_status') then
    create type plan_status as enum ('ready', 'active', 'archived', 'abandoned');
  end if;
  if not exists (select 1 from pg_type where typname = 'recipe_pick_source') then
    create type recipe_pick_source as enum ('user', 'system', 'swap');
  end if;
  if not exists (select 1 from pg_type where typname = 'task_status') then
    create type task_status as enum ('pending', 'done', 'skipped');
  end if;
  if not exists (select 1 from pg_type where typname = 'grocery_item_state') then
    create type grocery_item_state as enum ('to_buy', 'owned', 'verified_owned');
  end if;
  if not exists (select 1 from pg_type where typname = 'billing_plan') then
    create type billing_plan as enum ('free', 'premium');
  end if;
  if not exists (select 1 from pg_type where typname = 'source_report_status') then
    create type source_report_status as enum ('open', 'confirmed', 'dismissed');
  end if;
end
$$;
