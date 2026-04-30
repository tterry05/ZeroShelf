BEGIN;

create extension if not exists pgtap;

select plan(6);

insert into catalog.recipe_sources (id, source_name, source_domain, source_url, canonical_url, status)
values ('60000000-0000-0000-0000-000000000001', 'Source', 'example.com', 'https://example.com/t1', 'https://example.com/t1', 'active')
on conflict do nothing;

with updated as (
  update catalog.recipe_sources
  set source_name = 'Source Updated'
  where id = '60000000-0000-0000-0000-000000000001'
  returning updated_at
)
select ok((select updated_at from updated) > now() - interval '1 minute', 'set_updated_at updates timestamp');

insert into catalog.recipes (
  id,
  source_id,
  title,
  summary,
  source_url,
  source_name,
  meal_role,
  is_selectable
)
values (
  '70000000-0000-0000-0000-000000000001',
  '60000000-0000-0000-0000-000000000001',
  'Recipe Trigger',
  'Summary',
  'https://example.com/trigger',
  'Source',
  'dinner',
  true
)
on conflict do nothing;

update catalog.recipes
set title = 'Recipe Trigger Updated'
where id = '70000000-0000-0000-0000-000000000001';

select ok(
  (select count(*) from ops.recipe_embedding_jobs where recipe_id = '70000000-0000-0000-0000-000000000001') >= 1,
  'trg_recipe_embedding_from_recipe enqueues job'
);

insert into catalog.recipe_ingredients (
  recipe_id,
  position,
  raw_text,
  normalized_quantity_base,
  normalized_base_unit,
  optional
)
values (
  '70000000-0000-0000-0000-000000000001',
  1,
  'Ingredient',
  1,
  'unit',
  false
)
on conflict do nothing;

select ok(
  (select count(*) from ops.recipe_embedding_jobs where recipe_id = '70000000-0000-0000-0000-000000000001') >= 1,
  'trg_recipe_embedding_from_ingredient enqueues job'
);

insert into planner.plan_drafts (
  id,
  owner_id,
  preset_id,
  target_recipe_count,
  selected_recipe_count,
  status
)
values (
  '80000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000001',
  '40000000-0000-0000-0000-000000000001',
  3,
  0,
  'active'
)
on conflict do nothing;

insert into planner.plan_draft_recipes (
  draft_id,
  recipe_id,
  selection_order,
  pick_source,
  is_locked
)
values (
  '80000000-0000-0000-0000-000000000001',
  '70000000-0000-0000-0000-000000000001',
  1,
  'user',
  true
)
on conflict do nothing;

select is(
  (select selected_recipe_count from planner.plan_drafts where id = '80000000-0000-0000-0000-000000000001'),
  1,
  'trg_draft_selected_count_sync updates count'
);

insert into ops.recipe_import_runs (id, source_name, source_key, status)
values ('90000000-0000-0000-0000-000000000001', 'Source', 'source', 'running')
on conflict do nothing;

with updated as (
  update ops.recipe_import_runs
  set status = 'completed'
  where id = '90000000-0000-0000-0000-000000000001'
  returning updated_at
)
select ok((select updated_at from updated) > now() - interval '1 minute', 'import runs updated_at trigger');

insert into catalog.recipe_contents (
  recipe_id,
  content_status,
  content_source
)
values (
  '70000000-0000-0000-0000-000000000001',
  'external_only',
  'seed'
)
on conflict do nothing;

with updated as (
  update catalog.recipe_contents
  set content_source = 'updated'
  where recipe_id = '70000000-0000-0000-0000-000000000001'
  returning updated_at
)
select ok((select updated_at from updated) > now() - interval '1 minute', 'recipe_contents updated_at trigger');

select * from finish();

ROLLBACK;
