insert into catalog.normalized_ingredients (
  id,
  canonical_name,
  display_name,
  ingredient_family,
  package_unit_kind,
  shelf_life_days_open,
  shelf_life_days_unopened
)
values
  ('11111111-1111-1111-1111-111111111111', 'chicken breast', 'Chicken Breast', 'protein', 'weight', 2, 4),
  ('22222222-2222-2222-2222-222222222222', 'sour cream', 'Sour Cream', 'dairy', 'volume', 7, 30),
  ('33333333-3333-3333-3333-333333333333', 'fresh cilantro', 'Fresh Cilantro', 'herb', 'count', 3, 7),
  ('44444444-4444-4444-4444-444444444444', 'corn tortilla', 'Corn Tortillas', 'grain', 'count', 14, 30),
  ('55555555-5555-5555-5555-555555555555', 'black beans', 'Black Beans', 'legume', 'weight', 365, 365),
  ('66666666-6666-6666-6666-666666666666', 'ground turkey', 'Ground Turkey', 'protein', 'weight', 2, 3),
  ('77777777-7777-7777-7777-777777777777', 'chicken broth', 'Chicken Broth', 'stock', 'volume', 5, 180),
  ('88888888-8888-8888-8888-888888888888', 'crushed tomatoes', 'Crushed Tomatoes', 'tomato', 'weight', 7, 365),
  ('99999999-9999-9999-9999-999999999999', 'onion', 'Onion', 'produce', 'count', 14, 30)
on conflict (canonical_name) do nothing;

insert into catalog.retail_skus (
  id,
  normalized_ingredient_id,
  retailer_name,
  sku_name,
  package_quantity_base,
  package_base_unit,
  aisle_label,
  temp_zone,
  last_known_price_cents
)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Generic Market', 'Chicken Breast 1.5 lb pack', 24, 'oz', 'Protein (A4)', 'cold', 1199),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'Generic Market', 'Sour Cream 16 oz tub', 16, 'oz', 'Dairy (A3)', 'cold', 329),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', '33333333-3333-3333-3333-333333333333', 'Generic Market', 'Fresh Cilantro bunch', 1, 'bunch', 'Produce (A1)', 'ambient', 129),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', '44444444-4444-4444-4444-444444444444', 'Generic Market', 'Corn Tortillas 30 ct', 30, 'count', 'Bakery (A2)', 'ambient', 389),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '55555555-5555-5555-5555-555555555555', 'Generic Market', 'Black Beans 15 oz can', 15, 'oz', 'Pantry (A6)', 'ambient', 149),
  ('ffffffff-ffff-ffff-ffff-ffffffffffff', '66666666-6666-6666-6666-666666666666', 'Generic Market', 'Ground Turkey 16 oz pack', 16, 'oz', 'Protein (A4)', 'cold', 599),
  ('12121212-1212-1212-1212-121212121212', '77777777-7777-7777-7777-777777777777', 'Generic Market', 'Chicken Broth 32 oz carton', 32, 'oz', 'Pantry (A6)', 'ambient', 279),
  ('34343434-3434-3434-3434-343434343434', '88888888-8888-8888-8888-888888888888', 'Generic Market', 'Crushed Tomatoes 28 oz can', 28, 'oz', 'Pantry (A6)', 'ambient', 249),
  ('56565656-5656-5656-5656-565656565656', '99999999-9999-9999-9999-999999999999', 'Generic Market', 'Yellow Onion 2 lb bag', 4, 'count', 'Produce (A1)', 'ambient', 249)
on conflict do nothing;

insert into catalog.recipe_sources (
  id,
  source_name,
  source_domain,
  source_url,
  canonical_url,
  status
)
values
  ('0f000001-0000-0000-0000-000000000001', 'Cooking Light', 'cookinglight.com', 'https://www.cookinglight.com/recipes/skillet-chicken-enchiladas', 'https://www.cookinglight.com/recipes/skillet-chicken-enchiladas', 'active'),
  ('0f000002-0000-0000-0000-000000000002', 'Cooking Light', 'cookinglight.com', 'https://www.cookinglight.com/recipes/chicken-taco-bowls', 'https://www.cookinglight.com/recipes/chicken-taco-bowls', 'active'),
  ('0f000003-0000-0000-0000-000000000003', 'NYT Cooking', 'cooking.nytimes.com', 'https://cooking.nytimes.com/recipes/turkey-chili', 'https://cooking.nytimes.com/recipes/turkey-chili', 'active'),
  ('0f000004-0000-0000-0000-000000000004', 'Simply Recipes', 'simplyrecipes.com', 'https://www.simplyrecipes.com/recipes/tortilla_soup', 'https://www.simplyrecipes.com/recipes/tortilla_soup', 'active')
on conflict (source_url) do nothing;

insert into catalog.recipes (
  id,
  source_id,
  title,
  summary,
  image_url,
  source_url,
  source_name,
  source_category,
  source_area,
  servings_default,
  prep_time_minutes,
  cook_time_minutes,
  total_time_minutes,
  meal_role,
  batch_friendly,
  meal_prep_score,
  lunch_fit_score,
  dinner_fit_score,
  max_repeat_uses,
  cuisine_tags,
  dietary_tags,
  dish_type_tags,
  goal_tags,
  equipment_tags,
  is_selectable
)
values
  ('10000000-0000-0000-0000-000000000001', '0f000001-0000-0000-0000-000000000001', 'Skillet Chicken Enchiladas', 'Reusable anchor recipe for Mexican sets.', null, 'https://www.cookinglight.com/recipes/skillet-chicken-enchiladas', 'Cooking Light', 'Main', 'Mexican', 6, 20, 15, 35, 'dinner', true, 0.88, 0.25, 0.9, 3, '{"Mexican"}', '{"Dairy-Free"}', '{"main-course","casserole"}', '{"meal-prep","high-protein","family-friendly"}', '{"Oven","Stovetop"}', true),
  ('10000000-0000-0000-0000-000000000002', '0f000002-0000-0000-0000-000000000002', 'Chicken Taco Bowls', 'Lunch-friendly repeat recipe.', null, 'https://www.cookinglight.com/recipes/chicken-taco-bowls', 'Cooking Light', 'Main', 'Mexican', 4, 20, 10, 30, 'lunch', true, 0.92, 0.95, 0.45, 4, '{"Mexican"}', '{"Dairy-Free"}', '{"bowl","meal-prep"}', '{"meal-prep","high-protein","quick"}', '{"Stovetop"}', true),
  ('10000000-0000-0000-0000-000000000003', '0f000003-0000-0000-0000-000000000003', 'Turkey Chili', 'Batchable dinner block.', null, 'https://cooking.nytimes.com/recipes/turkey-chili', 'NYT Cooking', 'Main', 'American', 6, 20, 25, 45, 'dinner', true, 0.8, 0.3, 0.86, 3, '{"American"}', '{}', '{"stew","main-course"}', '{"meal-prep","high-protein","budget"}', '{"Stovetop"}', true),
  ('10000000-0000-0000-0000-000000000004', '0f000004-0000-0000-0000-000000000004', 'Tortilla Soup', 'Cleanup recipe for broth and tortillas.', null, 'https://www.simplyrecipes.com/recipes/tortilla_soup', 'Simply Recipes', 'Soup', 'Mexican', 5, 20, 15, 35, 'dinner', true, 0.84, 0.2, 0.82, 3, '{"Mexican"}', '{}', '{"soup","main-course"}', '{"family-friendly","budget"}', '{"Stovetop"}', true)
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
  ('10000000-0000-0000-0000-000000000001', 1, '1.5 lb chicken breast', '11111111-1111-1111-1111-111111111111', 24, 'oz', false),
  ('10000000-0000-0000-0000-000000000001', 2, '1 cup sour cream', '22222222-2222-2222-2222-222222222222', 8, 'oz', false),
  ('10000000-0000-0000-0000-000000000001', 3, '1 bunch fresh cilantro', '33333333-3333-3333-3333-333333333333', 1, 'bunch', false),
  ('10000000-0000-0000-0000-000000000001', 4, '10 corn tortillas', '44444444-4444-4444-4444-444444444444', 10, 'count', false),
  ('10000000-0000-0000-0000-000000000002', 1, '1 lb chicken breast', '11111111-1111-1111-1111-111111111111', 16, 'oz', false),
  ('10000000-0000-0000-0000-000000000002', 2, '0.5 cup sour cream', '22222222-2222-2222-2222-222222222222', 4, 'oz', false),
  ('10000000-0000-0000-0000-000000000002', 3, '1 bunch fresh cilantro', '33333333-3333-3333-3333-333333333333', 1, 'bunch', false),
  ('10000000-0000-0000-0000-000000000002', 4, '1 can black beans', '55555555-5555-5555-5555-555555555555', 15, 'oz', false),
  ('10000000-0000-0000-0000-000000000003', 1, '1 lb ground turkey', '66666666-6666-6666-6666-666666666666', 16, 'oz', false),
  ('10000000-0000-0000-0000-000000000003', 2, '28 oz crushed tomatoes', '88888888-8888-8888-8888-888888888888', 28, 'oz', false),
  ('10000000-0000-0000-0000-000000000003', 3, '1 onion', '99999999-9999-9999-9999-999999999999', 1, 'count', false),
  ('10000000-0000-0000-0000-000000000004', 1, '4 cups chicken broth', '77777777-7777-7777-7777-777777777777', 32, 'oz', false),
  ('10000000-0000-0000-0000-000000000004', 2, '4 corn tortillas', '44444444-4444-4444-4444-444444444444', 4, 'count', false),
  ('10000000-0000-0000-0000-000000000004', 3, '0.5 bunch fresh cilantro', '33333333-3333-3333-3333-333333333333', 0.5, 'bunch', false)
on conflict do nothing;
