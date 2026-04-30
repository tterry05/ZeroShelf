grant usage on schema catalog to anon, authenticated, service_role;
grant usage on schema planner to authenticated, service_role;
grant usage on schema billing to authenticated, service_role;
grant usage on schema ops to authenticated, service_role;

grant select on all tables in schema catalog to anon, authenticated, service_role;

grant select, insert, update, delete on table planner.presets to authenticated, service_role;
grant select, insert, update, delete on table planner.preset_baseline_items to authenticated, service_role;
grant select, insert, update, delete on table planner.preset_equipment to authenticated, service_role;
grant select, insert, update, delete on table planner.inventory_snapshots to authenticated, service_role;
grant select, insert, update, delete on table planner.inventory_items to authenticated, service_role;
grant select, insert, update, delete on table planner.plan_drafts to authenticated, service_role;
grant select, insert, update, delete on table planner.plan_draft_recipes to authenticated, service_role;
grant select, insert, update, delete on table planner.draft_recommendations to authenticated, service_role;
grant select, insert, update, delete on table planner.completion_requests to authenticated, service_role;
grant select, update on table planner.finished_plans to authenticated, service_role;
grant select on table planner.plan_recipes to authenticated, service_role;
grant select on table planner.plan_blocks to authenticated, service_role;
grant select, update on table planner.plan_tasks to authenticated, service_role;
grant select on table planner.grocery_lists to authenticated, service_role;
grant select on table planner.grocery_list_items to authenticated, service_role;
grant select on table planner.plan_swap_suggestions to authenticated, service_role;

grant select on table billing.user_entitlements to authenticated, service_role;
grant insert, update on table billing.user_entitlements to service_role;

grant insert on table ops.agent_logs to authenticated, service_role;
grant insert on table ops.runtime_issue_reports to authenticated, service_role;
grant select, insert on table ops.recipe_source_reports to authenticated, service_role;
