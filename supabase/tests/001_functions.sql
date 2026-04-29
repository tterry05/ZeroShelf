BEGIN;

create extension if not exists pgtap;

select plan(16);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

insert into catalog.recipe_sources (id, source_name, source_domain, source_url, canonical_url, status)
values
  ('10000000-0000-0000-0000-000000000001', 'Source', 'example.com', 'https://example.com/r1', 'https://example.com/r1', 'active'),
  ('10000000-0000-0000-0000-000000000002', 'Source', 'example.com', 'https://example.com/r2', 'https://example.com/r2', 'active')
on conflict do nothing;

insert into catalog.normalized_ingredients (id, canonical_name, display_name)
values
  ('20000000-0000-0000-0000-000000000001', 'chicken breast', 'Chicken Breast'),
  ('20000000-0000-0000-0000-000000000002', 'salt', 'Salt')
on conflict do nothing;

insert into catalog.recipes (
  id,
  source_id,
  title,
  summary,
  source_url,
  source_name,
  meal_role,
  cuisine_tags,
  dietary_tags,
  dish_type_tags,
  goal_tags,
  is_selectable,
  embedding,
  ingredient_embedding
)
values
  (
    '30000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    'Recipe A',
    'Summary',
    'https://example.com/r1',
    'Source',
    'dinner',
    array['Mexican'],
    array[]::text[],
    array[]::text[],
    array['meal-prep'],
    true,
    array_fill(0::float4, ARRAY[768])::vector(768),
    array_fill(0::float4, ARRAY[768])::vector(768)
  ),
  (
    '30000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000002',
    'Recipe B',
    'Summary',
    'https://example.com/r2',
    'Source',
    'dinner',
    array['Mexican'],
    array[]::text[],
    array[]::text[],
    array['meal-prep'],
    true,
    array_fill(1::float4, ARRAY[768])::vector(768),
    array_fill(1::float4, ARRAY[768])::vector(768)
  )
on conflict do nothing;

insert into catalog.recipe_ingredients (
  recipe_id,
  position,
  raw_text,
  normalized_ingredient_id,
  normalized_quantity_base,
  normalized_base_unit,
  optional
)
values
  ('30000000-0000-0000-0000-000000000001', 1, 'Chicken Breast', '20000000-0000-0000-0000-000000000001', 16, 'oz', false),
  ('30000000-0000-0000-0000-000000000001', 2, 'Salt', '20000000-0000-0000-0000-000000000002', 1, 'tsp', true)
on conflict do nothing;

select is((public.ensure_user_entitlement()).plan::text, 'free', 'ensure_user_entitlement creates free plan');
select is((select count(*) from billing.user_entitlements where owner_id = auth.uid()), 1::bigint, 'entitlement row exists');

insert into planner.presets (
  id,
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
  '40000000-0000-0000-0000-000000000001',
  auth.uid(),
  'Preset',
  7,
  3,
  2,
  'normal',
  array['Mexican'],
  array[]::text[],
  array['meal-prep'],
  array[]::text[],
  30,
  3
)
on conflict do nothing;

with draft as (
  select public.ensure_active_draft('40000000-0000-0000-0000-000000000001'::uuid, 3) as id
)
select is(
  (select target_recipe_count from planner.plan_drafts where id = draft.id),
  3,
  'ensure_active_draft sets target count'
)
from draft;

with result as (
  select *
  from public.upsert_current_preset(
    null,
    'Preset Two',
    10,
    4,
    2,
    'normal',
    array['Mexican'],
    array[]::text[],
    array['meal-prep'],
    array[]::text[],
    30,
    3,
    array['Salt', 'Rice'],
    array['Oven']
  )
)
select is(
  (select count(*) from planner.preset_baseline_items where preset_id = result.preset_id),
  2::bigint,
  'upsert_current_preset stores baseline items'
)
from result;

insert into planner.finished_plans (
  id,
  owner_id,
  preset_id,
  status,
  title,
  horizon_days,
  target_recipe_count,
  selected_recipe_count,
  added_recipe_count
)
values (
  '50000000-0000-0000-0000-000000000001',
  auth.uid(),
  '40000000-0000-0000-0000-000000000001',
  'ready',
  'Plan',
  7,
  3,
  0,
  0
)
on conflict do nothing;

select is((public.start_plan('50000000-0000-0000-0000-000000000001'::uuid)).status::text, 'active', 'start_plan activates plan');
select is((public.archive_plan('50000000-0000-0000-0000-000000000001'::uuid)).status::text, 'archived', 'archive_plan archives plan');

select ok(position('title: Recipe A' in public.format_recipe_embedding_text('30000000-0000-0000-0000-000000000001'::uuid)) > 0, 'format_recipe_embedding_text includes title');
select ok(position('chicken' in public.format_recipe_ingredient_embedding_text('30000000-0000-0000-0000-000000000001'::uuid)) > 0, 'format_recipe_ingredient_embedding_text includes ingredient');

select is(
  (select recipe_id from public.match_recipes(array_fill(0::float4, ARRAY[768])::vector(768), 1) limit 1),
  '30000000-0000-0000-0000-000000000001'::uuid,
  'match_recipes ranks closest embedding'
);

select ok(
  (select count(*) from public.rank_recipe_candidates(
    array_fill(0::float4, ARRAY[768])::vector(768),
    array_fill(0::float4, ARRAY[768])::vector(768),
    array[]::uuid[],
    array[]::uuid[],
    array[]::text[],
    array['Mexican'],
    array['meal-prep'],
    1
  )) >= 1,
  'rank_recipe_candidates returns rows'
);

select ok(
  public.report_recipe_source_issue(
    '30000000-0000-0000-0000-000000000001'::uuid,
    auth.uid(),
    'broken'
  ) is not null,
  'report_recipe_source_issue inserts report'
);

select is(
  (select broken_report_count from catalog.recipe_sources where id = '10000000-0000-0000-0000-000000000001'::uuid),
  1,
  'report_recipe_source_issue increments broken count'
);

insert into ops.recipe_source_reports (recipe_id, owner_id, reason)
values ('30000000-0000-0000-0000-000000000001', auth.uid(), 'extra');

select is(public.get_source_report_count(), 2, 'get_source_report_count filters by owner');

select ok(
  public.ingest_agent_log(
    'session',
    gen_random_uuid(),
    gen_random_uuid(),
    null,
    'source',
    'event',
    'runtime',
    'info',
    null,
    null,
    '{}'::jsonb,
    null,
    null
  ) is not null,
  'ingest_agent_log inserts row'
);

select ok(
  public.report_runtime_issue(
    'session',
    gen_random_uuid(),
    'source',
    'issue',
    'error',
    'title',
    'message',
    null,
    '{}'::jsonb,
    null
  ) is not null,
  'report_runtime_issue inserts row'
);

select * from finish();

ROLLBACK;
