create extension if not exists pg_trgm;

create index if not exists idx_normalized_ingredients_display_name_trgm
  on catalog.normalized_ingredients
  using gin (display_name gin_trgm_ops);

create index if not exists idx_retail_skus_ingredient_price
  on catalog.retail_skus(normalized_ingredient_id, last_known_price_cents);

create index if not exists idx_recipes_selectable_meal_prep
  on catalog.recipes(meal_prep_score desc)
  where is_selectable = true;

create index if not exists idx_recipe_ingredients_normalized_ingredient
  on catalog.recipe_ingredients(normalized_ingredient_id)
  where normalized_ingredient_id is not null;

create index if not exists idx_presets_owner_updated
  on planner.presets(owner_id, updated_at desc);

create index if not exists idx_inventory_snapshots_owner_status_created
  on planner.inventory_snapshots(owner_id, parse_status, created_at desc);

create index if not exists idx_inventory_snapshots_owner_preset_status_created
  on planner.inventory_snapshots(owner_id, preset_id, parse_status, created_at desc);

create index if not exists idx_inventory_items_snapshot
  on planner.inventory_items(snapshot_id);

create index if not exists idx_plan_drafts_owner_preset_status_updated
  on planner.plan_drafts(owner_id, preset_id, status, updated_at desc);

create index if not exists idx_plan_draft_recipes_draft_order
  on planner.plan_draft_recipes(draft_id, selection_order);

create index if not exists idx_draft_recommendations_draft_rank
  on planner.draft_recommendations(draft_id, rank);

create index if not exists idx_completion_requests_draft_hash_status_created
  on planner.completion_requests(draft_id, request_hash, status, created_at desc);

create index if not exists idx_finished_plans_owner_status_created
  on planner.finished_plans(owner_id, status, created_at desc);

create index if not exists idx_finished_plans_completion_request
  on planner.finished_plans(completion_request_id);

create index if not exists idx_plan_recipes_plan_sort
  on planner.plan_recipes(plan_id, sort_order);

create index if not exists idx_plan_blocks_plan_sort
  on planner.plan_blocks(plan_id, sort_order);

create index if not exists idx_plan_tasks_plan_sort
  on planner.plan_tasks(plan_id, sort_order);

create index if not exists idx_grocery_list_items_list_created
  on planner.grocery_list_items(grocery_list_id, created_at);

create index if not exists idx_recipe_source_reports_owner_created
  on ops.recipe_source_reports(owner_id, created_at desc)
  where owner_id is not null;

create index if not exists idx_recipe_source_checks_source_created
  on ops.recipe_source_checks(source_id, created_at desc);
