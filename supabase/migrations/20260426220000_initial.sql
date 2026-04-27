create extension if not exists pgcrypto;
create extension if not exists vector;
create extension if not exists pg_net;

create schema if not exists catalog;
create schema if not exists planner;
create schema if not exists billing;
create schema if not exists ops;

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

create or replace function ops.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists catalog.recipe_sources (
  id uuid primary key default gen_random_uuid(),
  source_name text not null,
  source_domain text not null,
  source_url text not null unique,
  canonical_url text,
  status source_status not null default 'active',
  last_http_status integer,
  last_checked_at timestamptz,
  last_content_hash text,
  broken_report_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists catalog.normalized_ingredients (
  id uuid primary key default gen_random_uuid(),
  canonical_name text not null unique,
  display_name text not null,
  ingredient_family text,
  package_unit_kind text,
  default_density numeric(12,4),
  default_piece_grams numeric(12,4),
  shelf_life_days_open numeric(8,2),
  shelf_life_days_unopened numeric(8,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists catalog.retail_skus (
  id uuid primary key default gen_random_uuid(),
  normalized_ingredient_id uuid not null references catalog.normalized_ingredients(id) on delete cascade,
  retailer_name text,
  sku_name text not null,
  external_sku_id text,
  package_quantity_base numeric(12,4) not null,
  package_base_unit text not null,
  aisle_label text,
  temp_zone text,
  last_known_price_cents integer,
  price_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists catalog.recipes (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references catalog.recipe_sources(id) on delete restrict,
  title text not null,
  summary text,
  image_url text,
  source_url text not null,
  source_name text not null,
  source_category text,
  source_area text,
  servings_default numeric(8,2),
  prep_time_minutes integer,
  cook_time_minutes integer,
  total_time_minutes integer,
  meal_role meal_role not null default 'either',
  batch_friendly boolean not null default false,
  meal_prep_score numeric(8,4) not null default 0,
  lunch_fit_score numeric(8,4) not null default 0,
  dinner_fit_score numeric(8,4) not null default 0,
  max_repeat_uses integer not null default 3,
  cuisine_tags text[] not null default '{}',
  dietary_tags text[] not null default '{}',
  dish_type_tags text[] not null default '{}',
  goal_tags text[] not null default '{}',
  equipment_tags text[] not null default '{}',
  is_selectable boolean not null default true,
  embedding vector(768),
  embedding_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists catalog.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references catalog.recipes(id) on delete cascade,
  position integer not null,
  raw_text text not null,
  normalized_ingredient_id uuid references catalog.normalized_ingredients(id) on delete set null,
  quantity_value numeric(12,4),
  quantity_unit text,
  normalized_quantity_base numeric(12,4),
  normalized_base_unit text,
  optional boolean not null default false,
  pantry_staple_candidate boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (recipe_id, position)
);

create table if not exists planner.presets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  name text not null,
  horizon_days integer not null check (horizon_days in (7, 14, 21)),
  target_recipe_count integer not null check (target_recipe_count > 0),
  eater_count integer not null check (eater_count > 0),
  appetite_profile appetite_profile not null default 'normal',
  cuisines text[] not null default '{}',
  dietary_tags text[] not null default '{}',
  goal_tags text[] not null default '{}',
  excluded_tags text[] not null default '{}',
  max_prep_minutes integer,
  effort_level smallint check (effort_level between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists planner.preset_baseline_items (
  preset_id uuid not null references planner.presets(id) on delete cascade,
  item_name text not null,
  primary key (preset_id, item_name)
);

create table if not exists planner.preset_equipment (
  preset_id uuid not null references planner.presets(id) on delete cascade,
  equipment_name text not null,
  primary key (preset_id, equipment_name)
);

create table if not exists planner.inventory_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  preset_id uuid references planner.presets(id) on delete set null,
  raw_input_text text not null,
  parser_model text,
  parse_status text not null default 'queued',
  parsed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists planner.inventory_items (
  id uuid primary key default gen_random_uuid(),
  snapshot_id uuid not null references planner.inventory_snapshots(id) on delete cascade,
  normalized_ingredient_id uuid references catalog.normalized_ingredients(id) on delete set null,
  display_name text not null,
  quantity_value numeric(12,4),
  quantity_unit text,
  normalized_quantity_base numeric(12,4),
  normalized_base_unit text,
  confidence_score numeric(5,4),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists planner.plan_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  preset_id uuid not null references planner.presets(id) on delete restrict,
  status draft_status not null default 'active',
  target_recipe_count integer not null,
  selected_recipe_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists planner.plan_draft_recipes (
  draft_id uuid not null references planner.plan_drafts(id) on delete cascade,
  recipe_id uuid not null references catalog.recipes(id) on delete cascade,
  pick_source recipe_pick_source not null default 'user',
  selection_order integer not null,
  is_locked boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (draft_id, recipe_id)
);

create table if not exists planner.draft_recommendations (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references planner.plan_drafts(id) on delete cascade,
  recipe_id uuid not null references catalog.recipes(id) on delete cascade,
  rank integer not null,
  vector_distance numeric(12,8),
  compatibility_score numeric(12,8),
  shared_ingredient_score numeric(12,8),
  new_items_count integer,
  explanation_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (draft_id, recipe_id)
);

create table if not exists planner.completion_requests (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references planner.plan_drafts(id) on delete restrict,
  inventory_snapshot_id uuid references planner.inventory_snapshots(id) on delete set null,
  status completion_status not null default 'queued',
  planner_version text not null,
  request_hash text not null,
  failure_reason text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table if not exists planner.finished_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  preset_id uuid not null references planner.presets(id) on delete restrict,
  source_draft_id uuid not null references planner.plan_drafts(id) on delete restrict,
  completion_request_id uuid not null references planner.completion_requests(id) on delete restrict,
  status plan_status not null default 'ready',
  title text not null,
  horizon_days integer not null,
  target_recipe_count integer not null,
  selected_recipe_count integer not null,
  added_recipe_count integer not null default 0,
  estimated_meals_covered integer,
  estimated_total_cost_cents integer,
  reuse_score numeric(8,4),
  leftover_disclosure jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists planner.plan_recipes (
  plan_id uuid not null references planner.finished_plans(id) on delete cascade,
  recipe_id uuid not null references catalog.recipes(id) on delete restrict,
  pick_source recipe_pick_source not null,
  sort_order integer not null,
  batch_multiplier numeric(8,2) not null default 1,
  estimated_servings numeric(8,2),
  estimated_meal_uses integer,
  explanation_json jsonb not null default '{}'::jsonb,
  leftover_tip_json jsonb not null default '{}'::jsonb,
  primary key (plan_id, recipe_id)
);

create table if not exists planner.plan_blocks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references planner.finished_plans(id) on delete cascade,
  sort_order integer not null,
  label text not null,
  block_kind text not null,
  meal_role meal_role,
  recipe_id uuid references catalog.recipes(id) on delete set null,
  start_day_index integer,
  end_day_index integer,
  explanation text,
  created_at timestamptz not null default now()
);

create table if not exists planner.plan_tasks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references planner.finished_plans(id) on delete cascade,
  related_block_id uuid references planner.plan_blocks(id) on delete set null,
  sort_order integer not null,
  title text not null,
  details text,
  est_minutes integer,
  status task_status not null default 'pending',
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists planner.grocery_lists (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null unique references planner.finished_plans(id) on delete cascade,
  estimated_total_cost_cents integer,
  market_accuracy_score numeric(8,4),
  created_at timestamptz not null default now()
);

create table if not exists planner.grocery_list_items (
  id uuid primary key default gen_random_uuid(),
  grocery_list_id uuid not null references planner.grocery_lists(id) on delete cascade,
  normalized_ingredient_id uuid references catalog.normalized_ingredients(id) on delete set null,
  sku_id uuid references catalog.retail_skus(id) on delete set null,
  display_name text not null,
  quantity_display text not null,
  aisle_label text,
  temp_zone text,
  item_state grocery_item_state not null default 'to_buy',
  purchase_required boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists billing.user_entitlements (
  owner_id uuid primary key,
  plan billing_plan not null default 'free',
  free_completed_plan_count integer not null default 0,
  free_completed_plan_limit integer not null default 1,
  premium_current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists ops.recipe_embedding_jobs (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references catalog.recipes(id) on delete cascade,
  status text not null default 'queued',
  attempt_count integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (recipe_id)
);

create table if not exists ops.recipe_source_reports (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references catalog.recipes(id) on delete cascade,
  owner_id uuid,
  status source_report_status not null default 'open',
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists ops.recipe_source_checks (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references catalog.recipe_sources(id) on delete cascade,
  http_status integer,
  content_hash text,
  check_status text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_recipes_source on catalog.recipes(source_id);
create index if not exists idx_recipe_ingredients_recipe on catalog.recipe_ingredients(recipe_id);
create index if not exists idx_drafts_owner on planner.plan_drafts(owner_id, updated_at desc);
create index if not exists idx_finished_plans_owner on planner.finished_plans(owner_id, created_at desc);
create index if not exists idx_embedding_jobs_status on ops.recipe_embedding_jobs(status, updated_at);
create index if not exists idx_source_reports_recipe on ops.recipe_source_reports(recipe_id, created_at desc);

create index if not exists idx_recipes_embedding_hnsw
  on catalog.recipes
  using hnsw (embedding vector_cosine_ops);

create or replace function catalog.format_recipe_embedding_text(p_recipe_id uuid)
returns text
language sql
stable
as $$
  with recipe_row as (
    select
      r.id,
      r.title,
      r.meal_role,
      r.cuisine_tags,
      r.dietary_tags,
      r.dish_type_tags,
      r.goal_tags,
      r.source_category,
      r.source_area
    from catalog.recipes r
    where r.id = p_recipe_id
  ),
  ingredient_row as (
    select
      ri.recipe_id,
      string_agg(
        coalesce(ni.canonical_name, ri.raw_text),
        ', ' order by ri.position
      ) as ingredient_text
    from catalog.recipe_ingredients ri
    left join catalog.normalized_ingredients ni
      on ni.id = ri.normalized_ingredient_id
    where ri.recipe_id = p_recipe_id
    group by ri.recipe_id
  )
  select concat(
    'title: ',
    rr.title,
    ' | text: ',
    concat_ws(
      ' | ',
      'meal_role: ' || rr.meal_role::text,
      'cuisines: ' || coalesce(array_to_string(rr.cuisine_tags, ', '), 'none'),
      'dietary_tags: ' || coalesce(array_to_string(rr.dietary_tags, ', '), 'none'),
      'dish_types: ' || coalesce(array_to_string(rr.dish_type_tags, ', '), 'none'),
      'goal_tags: ' || coalesce(array_to_string(rr.goal_tags, ', '), 'none'),
      'source_category: ' || coalesce(rr.source_category, 'none'),
      'source_area: ' || coalesce(rr.source_area, 'none'),
      'ingredients: ' || coalesce(ir.ingredient_text, 'none')
    )
  )
  from recipe_row rr
  left join ingredient_row ir on ir.recipe_id = rr.id;
$$;

create or replace function public.format_recipe_embedding_text(p_recipe_id uuid)
returns text
language sql
stable
as $$
  select catalog.format_recipe_embedding_text(p_recipe_id);
$$;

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

create or replace function ops.trg_recipe_embedding_from_recipe()
returns trigger
language plpgsql
as $$
begin
  perform ops.enqueue_recipe_embedding_job(new.id);
  return new;
end;
$$;

create or replace function ops.trg_recipe_embedding_from_ingredient()
returns trigger
language plpgsql
as $$
declare
  target_recipe_id uuid;
begin
  target_recipe_id := coalesce(new.recipe_id, old.recipe_id);
  perform ops.enqueue_recipe_embedding_job(target_recipe_id);
  return coalesce(new, old);
end;
$$;

create or replace function ops.sync_draft_selected_count()
returns trigger
language plpgsql
as $$
declare
  target_draft_id uuid;
begin
  target_draft_id := coalesce(new.draft_id, old.draft_id);

  update planner.plan_drafts
  set selected_recipe_count = (
    select count(*)
    from planner.plan_draft_recipes
    where draft_id = target_draft_id
  ),
  updated_at = now()
  where id = target_draft_id;

  return coalesce(new, old);
end;
$$;

create or replace function ops.report_recipe_source_issue(
  p_recipe_id uuid,
  p_owner_id uuid,
  p_reason text
)
returns uuid
language plpgsql
as $$
declare
  report_id uuid;
  target_source_id uuid;
begin
  insert into ops.recipe_source_reports (recipe_id, owner_id, reason)
  values (p_recipe_id, p_owner_id, p_reason)
  returning id into report_id;

  select source_id into target_source_id
  from catalog.recipes
  where id = p_recipe_id;

  update catalog.recipe_sources
  set broken_report_count = broken_report_count + 1,
      status = case
        when status = 'active' then 'review_required'
        else status
      end,
      updated_at = now()
  where id = target_source_id;

  insert into ops.recipe_source_checks (source_id, check_status)
  values (target_source_id, 'queued');

  return report_id;
end;
$$;

create or replace function public.match_recipes(
  query_embedding vector(768),
  match_count integer default 20
)
returns table (
  recipe_id uuid,
  title text,
  source_url text,
  meal_role meal_role,
  vector_distance double precision
)
language sql
stable
as $$
  with ranked as (
    select
      r.id as recipe_id,
      r.title,
      r.source_url,
      r.meal_role,
      (r.embedding <=> query_embedding) as vector_distance
    from catalog.recipes r
    join catalog.recipe_sources s on s.id = r.source_id
    where r.embedding is not null
      and r.is_selectable = true
      and s.status = 'active'
    order by r.embedding <=> query_embedding
    limit greatest(match_count * 5, 50)
  )
  select *
  from ranked
  order by vector_distance asc
  limit match_count;
$$;

drop trigger if exists trg_recipe_embedding_from_recipe on catalog.recipes;
create trigger trg_recipe_embedding_from_recipe
after insert or update of title, summary, meal_role, cuisine_tags, dietary_tags, dish_type_tags, goal_tags, source_category, source_area
on catalog.recipes
for each row
execute function ops.trg_recipe_embedding_from_recipe();

drop trigger if exists trg_recipe_embedding_from_ingredient on catalog.recipe_ingredients;
create trigger trg_recipe_embedding_from_ingredient
after insert or update or delete
on catalog.recipe_ingredients
for each row
execute function ops.trg_recipe_embedding_from_ingredient();

drop trigger if exists trg_draft_selected_count_sync on planner.plan_draft_recipes;
create trigger trg_draft_selected_count_sync
after insert or update or delete
on planner.plan_draft_recipes
for each row
execute function ops.sync_draft_selected_count();

drop trigger if exists trg_recipe_sources_updated_at on catalog.recipe_sources;
create trigger trg_recipe_sources_updated_at
before update on catalog.recipe_sources
for each row execute function ops.set_updated_at();

drop trigger if exists trg_normalized_ingredients_updated_at on catalog.normalized_ingredients;
create trigger trg_normalized_ingredients_updated_at
before update on catalog.normalized_ingredients
for each row execute function ops.set_updated_at();

drop trigger if exists trg_retail_skus_updated_at on catalog.retail_skus;
create trigger trg_retail_skus_updated_at
before update on catalog.retail_skus
for each row execute function ops.set_updated_at();

drop trigger if exists trg_recipes_updated_at on catalog.recipes;
create trigger trg_recipes_updated_at
before update on catalog.recipes
for each row execute function ops.set_updated_at();

drop trigger if exists trg_recipe_ingredients_updated_at on catalog.recipe_ingredients;
create trigger trg_recipe_ingredients_updated_at
before update on catalog.recipe_ingredients
for each row execute function ops.set_updated_at();

drop trigger if exists trg_presets_updated_at on planner.presets;
create trigger trg_presets_updated_at
before update on planner.presets
for each row execute function ops.set_updated_at();

drop trigger if exists trg_plan_drafts_updated_at on planner.plan_drafts;
create trigger trg_plan_drafts_updated_at
before update on planner.plan_drafts
for each row execute function ops.set_updated_at();

drop trigger if exists trg_finished_plans_updated_at on planner.finished_plans;
create trigger trg_finished_plans_updated_at
before update on planner.finished_plans
for each row execute function ops.set_updated_at();

drop trigger if exists trg_billing_user_entitlements_updated_at on billing.user_entitlements;
create trigger trg_billing_user_entitlements_updated_at
before update on billing.user_entitlements
for each row execute function ops.set_updated_at();

drop trigger if exists trg_recipe_embedding_jobs_updated_at on ops.recipe_embedding_jobs;
create trigger trg_recipe_embedding_jobs_updated_at
before update on ops.recipe_embedding_jobs
for each row execute function ops.set_updated_at();

alter table catalog.recipe_sources enable row level security;
alter table catalog.normalized_ingredients enable row level security;
alter table catalog.retail_skus enable row level security;
alter table catalog.recipes enable row level security;
alter table catalog.recipe_ingredients enable row level security;

create policy catalog_recipe_sources_read
on catalog.recipe_sources
for select
to anon, authenticated
using (true);

create policy catalog_normalized_ingredients_read
on catalog.normalized_ingredients
for select
to anon, authenticated
using (true);

create policy catalog_retail_skus_read
on catalog.retail_skus
for select
to anon, authenticated
using (true);

create policy catalog_recipes_read
on catalog.recipes
for select
to anon, authenticated
using (true);

create policy catalog_recipe_ingredients_read
on catalog.recipe_ingredients
for select
to anon, authenticated
using (true);

alter table planner.presets enable row level security;
alter table planner.preset_baseline_items enable row level security;
alter table planner.preset_equipment enable row level security;
alter table planner.inventory_snapshots enable row level security;
alter table planner.inventory_items enable row level security;
alter table planner.plan_drafts enable row level security;
alter table planner.plan_draft_recipes enable row level security;
alter table planner.draft_recommendations enable row level security;
alter table planner.completion_requests enable row level security;
alter table planner.finished_plans enable row level security;
alter table planner.plan_recipes enable row level security;
alter table planner.plan_blocks enable row level security;
alter table planner.plan_tasks enable row level security;
alter table planner.grocery_lists enable row level security;
alter table planner.grocery_list_items enable row level security;

create policy planner_presets_owner_select
on planner.presets
for select
to authenticated
using (owner_id = auth.uid());

create policy planner_presets_owner_insert
on planner.presets
for insert
to authenticated
with check (owner_id = auth.uid());

create policy planner_presets_owner_update
on planner.presets
for update
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy planner_presets_owner_delete
on planner.presets
for delete
to authenticated
using (owner_id = auth.uid());

create policy planner_preset_baseline_items_owner_all
on planner.preset_baseline_items
for all
to authenticated
using (
  exists (
    select 1
    from planner.presets p
    where p.id = preset_id
      and p.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from planner.presets p
    where p.id = preset_id
      and p.owner_id = auth.uid()
  )
);

create policy planner_preset_equipment_owner_all
on planner.preset_equipment
for all
to authenticated
using (
  exists (
    select 1
    from planner.presets p
    where p.id = preset_id
      and p.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from planner.presets p
    where p.id = preset_id
      and p.owner_id = auth.uid()
  )
);

create policy planner_inventory_snapshots_owner_all
on planner.inventory_snapshots
for all
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy planner_inventory_items_owner_all
on planner.inventory_items
for all
to authenticated
using (
  exists (
    select 1
    from planner.inventory_snapshots s
    where s.id = snapshot_id
      and s.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from planner.inventory_snapshots s
    where s.id = snapshot_id
      and s.owner_id = auth.uid()
  )
);

create policy planner_plan_drafts_owner_all
on planner.plan_drafts
for all
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy planner_plan_draft_recipes_owner_all
on planner.plan_draft_recipes
for all
to authenticated
using (
  exists (
    select 1
    from planner.plan_drafts d
    where d.id = draft_id
      and d.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from planner.plan_drafts d
    where d.id = draft_id
      and d.owner_id = auth.uid()
  )
);

create policy planner_draft_recommendations_owner_read
on planner.draft_recommendations
for select
to authenticated
using (
  exists (
    select 1
    from planner.plan_drafts d
    where d.id = draft_id
      and d.owner_id = auth.uid()
  )
);

create policy planner_completion_requests_owner_read
on planner.completion_requests
for select
to authenticated
using (
  exists (
    select 1
    from planner.plan_drafts d
    where d.id = draft_id
      and d.owner_id = auth.uid()
  )
);

create policy planner_finished_plans_owner_read
on planner.finished_plans
for select
to authenticated
using (owner_id = auth.uid());

create policy planner_finished_plans_owner_update
on planner.finished_plans
for update
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy planner_plan_recipes_owner_read
on planner.plan_recipes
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

create policy planner_plan_blocks_owner_read
on planner.plan_blocks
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

create policy planner_plan_tasks_owner_all
on planner.plan_tasks
for all
to authenticated
using (
  exists (
    select 1
    from planner.finished_plans p
    where p.id = plan_id
      and p.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from planner.finished_plans p
    where p.id = plan_id
      and p.owner_id = auth.uid()
  )
);

create policy planner_grocery_lists_owner_read
on planner.grocery_lists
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

create policy planner_grocery_list_items_owner_read
on planner.grocery_list_items
for select
to authenticated
using (
  exists (
    select 1
    from planner.grocery_lists g
    join planner.finished_plans p on p.id = g.plan_id
    where g.id = grocery_list_id
      and p.owner_id = auth.uid()
  )
);

alter table billing.user_entitlements enable row level security;
create policy billing_user_entitlements_owner_read
on billing.user_entitlements
for select
to authenticated
using (owner_id = auth.uid());

alter table ops.recipe_embedding_jobs enable row level security;
alter table ops.recipe_source_reports enable row level security;
alter table ops.recipe_source_checks enable row level security;
