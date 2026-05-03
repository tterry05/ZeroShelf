# USDA Ingredient Import Runbook

This runbook covers the USDA FoodData Central pass that normalizes ingredient names into `catalog.normalized_ingredients` and backfills matching `catalog.recipe_ingredients.normalized_ingredient_id` links.

## What It Writes

- `catalog.normalized_ingredients`
- `catalog.recipe_ingredients`
- `ops.usda_import_runs`
- `ops.usda_import_run_items`

It does **not** try to invent retail SKU pricing or package sizes unless the USDA record provides an unambiguous package-like quantity.

## Required Env

```env
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-jwt>
USDA_API_KEY=<FoodData Central API key>
```

## Default Import

The default mode reads existing recipe ingredient text from the database, canonicalizes it, searches USDA FoodData Central, and imports the best match.

```bash
npm run import:usda
```

Useful options:

```bash
npm run import:usda -- --limit 100
npm run import:usda -- --page-size 10
npm run import:usda -- --overwrite-links
```

## Explicit Query List

If you want to seed a specific list instead of deriving terms from the DB:

```bash
npm run import:usda -- --query "chicken breast, onion, cilantro"
npm run import:usda -- --query-file artifacts/usda/queries.txt
```

## Verification

After the import finishes, verify the live rows with:

```bash
npm run import:verify:usda
```

That check confirms:

- the import run exists
- at least one USDA result was imported
- the imported normalized ingredients exist in `catalog.normalized_ingredients`
- the imported ids are linked back to `catalog.recipe_ingredients`

## Notes

- USDA does not give you a full retail SKU catalog, so this path is for canonical ingredient normalization first.
- If you want retail package mapping, we need a second source or a manual SKU import pass.
