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

drop trigger if exists trg_recipe_import_runs_updated_at on ops.recipe_import_runs;
create trigger trg_recipe_import_runs_updated_at
before update on ops.recipe_import_runs
for each row
execute function ops.set_updated_at();

drop trigger if exists trg_recipe_import_run_items_updated_at on ops.recipe_import_run_items;
create trigger trg_recipe_import_run_items_updated_at
before update on ops.recipe_import_run_items
for each row
execute function ops.set_updated_at();

drop trigger if exists trg_usda_import_runs_updated_at on ops.usda_import_runs;
create trigger trg_usda_import_runs_updated_at
before update on ops.usda_import_runs
for each row
execute function ops.set_updated_at();

drop trigger if exists trg_usda_import_run_items_updated_at on ops.usda_import_run_items;
create trigger trg_usda_import_run_items_updated_at
before update on ops.usda_import_run_items
for each row
execute function ops.set_updated_at();

drop trigger if exists trg_recipe_contents_updated_at on catalog.recipe_contents;
create trigger trg_recipe_contents_updated_at
before update on catalog.recipe_contents
for each row execute function ops.set_updated_at();
