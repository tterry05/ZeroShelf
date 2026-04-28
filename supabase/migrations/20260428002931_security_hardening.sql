revoke usage on schema catalog from anon;
revoke usage on schema planner from anon;
revoke usage on schema billing from anon;
revoke usage on schema ops from anon;

revoke all on all tables in schema catalog from anon;
revoke all on all tables in schema planner from anon;
revoke all on all tables in schema billing from anon;
revoke all on all tables in schema ops from anon;

grant usage on schema catalog to authenticated, service_role;
grant usage on schema planner to authenticated, service_role;
grant usage on schema billing to authenticated, service_role;
grant usage on schema ops to authenticated, service_role;

drop policy if exists catalog_recipe_sources_read on catalog.recipe_sources;
create policy catalog_recipe_sources_read
on catalog.recipe_sources
for select
to authenticated
using (true);

drop policy if exists catalog_normalized_ingredients_read on catalog.normalized_ingredients;
create policy catalog_normalized_ingredients_read
on catalog.normalized_ingredients
for select
to authenticated
using (true);

drop policy if exists catalog_retail_skus_read on catalog.retail_skus;
create policy catalog_retail_skus_read
on catalog.retail_skus
for select
to authenticated
using (true);

drop policy if exists catalog_recipes_read on catalog.recipes;
create policy catalog_recipes_read
on catalog.recipes
for select
to authenticated
using (true);

drop policy if exists catalog_recipe_ingredients_read on catalog.recipe_ingredients;
create policy catalog_recipe_ingredients_read
on catalog.recipe_ingredients
for select
to authenticated
using (true);

revoke all on function public.format_recipe_embedding_text(uuid) from public, anon, authenticated;
grant execute on function public.format_recipe_embedding_text(uuid) to service_role;

revoke all on function public.match_recipes(vector(768), integer) from public, anon, authenticated;
grant execute on function public.match_recipes(vector(768), integer) to authenticated, service_role;

revoke all on function public.ensure_user_entitlement() from public, anon, authenticated;
grant execute on function public.ensure_user_entitlement() to authenticated, service_role;

revoke all on function public.ensure_active_draft(uuid, integer) from public, anon, authenticated;
grant execute on function public.ensure_active_draft(uuid, integer) to authenticated, service_role;

revoke all on function public.upsert_current_preset(uuid, text, integer, integer, integer, planner.appetite_profile, text[], text[], text[], text[], integer, smallint, text[], text[]) from public, anon, authenticated;
grant execute on function public.upsert_current_preset(uuid, text, integer, integer, integer, planner.appetite_profile, text[], text[], text[], text[], integer, smallint, text[], text[]) to authenticated, service_role;

revoke all on function public.start_plan(uuid) from public, anon, authenticated;
grant execute on function public.start_plan(uuid) to authenticated, service_role;

revoke all on function public.archive_plan(uuid) from public, anon, authenticated;
grant execute on function public.archive_plan(uuid) to authenticated, service_role;

revoke all on function public.get_source_report_count() from public, anon, authenticated;
grant execute on function public.get_source_report_count() to authenticated, service_role;
