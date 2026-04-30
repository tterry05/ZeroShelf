grant select, insert, update on table catalog.recipe_sources to service_role;
grant select, insert, update on table catalog.recipes to service_role;
grant select, insert, update on table catalog.normalized_ingredients to service_role;
grant select, insert, update, delete on table catalog.recipe_ingredients to service_role;
grant select, insert, update, delete on table catalog.recipe_contents to service_role;
