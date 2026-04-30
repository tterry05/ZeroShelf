# Ingredient Data: What ZeroShelf Needs + Recommended Sources

ZeroShelf stores ingredient metadata at two levels:

## 1) Generic Ingredient (Normalized)

Table: `catalog.normalized_ingredients`

Fields used by the product:

- `canonical_name`, `display_name`: stable identity + UI label
- `ingredient_family`: coarse grouping (protein/carb/dairy/liquid/herb/etc.)
- `package_unit_kind`: how it is typically purchased/handled (`mass`, `volume`, or `each`)
- `default_density`: optional, used to convert between volume and mass when recipes are inconsistent (g/ml)
- `default_piece_grams`: optional, used when items are counted (e.g. “1 onion”) (g/each)
- `shelf_life_days_open` / `shelf_life_days_unopened`: optional, used for leftover pressure modeling

## 2) Retail Package / SKU

Table: `catalog.retail_skus`

Fields used by the product:

- `package_quantity_base` + `package_base_unit`: what the shopper buys (e.g. 454 g, 1 L)
- `aisle_label` + `temp_zone`: used to group grocery output
- `last_known_price_cents`: optional, used for budget signals

## Is USDA FoodData Central Enough?

USDA FoodData Central is excellent for:

- canonical food names
- nutrient profiles (if you need them later)
- portion weights (useful for `default_piece_grams` and sometimes for density)

But USDA is not enough by itself for:

- real retail package sizes and packaging units (SKU-level metadata)
- shelf-life expectations
- real retail pricing
- product images

## Recommendation For MVP

Use a hybrid:

1. USDA FoodData Central (FDC) to enrich *generic* ingredient rows:
   - set `default_piece_grams` where portion weights exist
   - optionally infer `package_unit_kind` for “each” items

2. Open Food Facts (OFF) later for packaged/SKU metadata:
   - product quantity, serving size, categories, brands, ingredient lists, labels
   - useful to seed `catalog.retail_skus` for common normalized ingredients

MVP stance: you can ship without full SKU coverage, but the “no stranded ingredients” promise gets much stronger once `retail_skus` coverage exists for the common ingredient set.

