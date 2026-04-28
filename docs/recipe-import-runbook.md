# Recipe Import Runbook

This is the shortest path to load a real recipe catalog into ZeroShelf.

The importer is already implemented. Your job is just:

1. set the needed keys
2. run a small controlled import
3. verify the imported recipes
4. expand to a larger batch

## What the importer does

`npm run import:themealdb` now does all of this:

- pulls recipes from TheMealDB
- filters out breakfast and dessert by default
- builds a normalized ZeroShelf recipe object
- uses the deployed `recipe-source-normalize` Edge Function for Gemini-based tagging and metadata shaping
- upserts:
  - `catalog.recipe_sources`
  - `catalog.recipes`
  - `catalog.recipe_ingredients`
  - `catalog.normalized_ingredients`
- calls the deployed `recipe-embedding` function so both:
  - `embedding`
  - `ingredient_embedding`
  are generated
- writes an import artifact JSON file under `artifacts/recipe-imports/`
- writes import audit rows into:
  - `ops.recipe_import_runs`
  - `ops.recipe_import_run_items`

## Keys you need

Put these in your local `.env`:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
THEMEALDB_API_KEY=1
```

Notes:

- `THEMEALDB_API_KEY=1` is valid for development and educational use.
- For a broader production import, use your TheMealDB supporter key.
- Gemini is not called from the local script directly.
- The importer relies on the deployed Supabase Edge Functions, so your Supabase project must already have the Gemini secrets set.

## First-time setup

Run this once after pulling the latest repo changes:

```bash
npm install
npm run db:push -- --include-all --yes
```

The DB push is important because the importer uses:

- `ops.recipe_import_runs`
- `ops.recipe_import_run_items`

## Recommended first run

Do a small, real batch first:

```bash
npm run import:themealdb -- --category Chicken --limit 10
```

That gives you:

- a narrow set
- useful high-protein dinner candidates
- fast feedback if something about the normalization or embedding flow needs tuning

## Dry run

If you want to validate source fetching and mapping without writing anything:

```bash
npm run import:themealdb -- --category Chicken --limit 5 --dry-run --skip-ai
```

This does not write to Supabase.

## Useful flags

### Import one category

```bash
npm run import:themealdb -- --category Seafood --limit 20
```

### Import one area

```bash
npm run import:themealdb -- --area Canadian --limit 20
```

### Import with more parallelism

```bash
npm run import:themealdb -- --category Chicken --limit 25 --concurrency 3
```

### Skip Gemini normalization

```bash
npm run import:themealdb -- --category Chicken --limit 10 --skip-ai
```

Only use this if Gemini is temporarily unavailable. The import still works, but category and tag quality will be weaker.

### Skip embedding backfill

```bash
npm run import:themealdb -- --category Chicken --limit 10 --skip-embeddings
```

Only use this if you want to import first and backfill later.

### Include breakfast

```bash
npm run import:themealdb -- --category Breakfast --include-breakfast
```

### Include desserts

```bash
npm run import:themealdb -- --category Dessert --include-desserts
```

## Verification

After a real import run:

```bash
npm run import:verify
```

Or target a specific run:

```bash
npm run import:verify -- --run-id YOUR_RUN_ID
```

What the verifier checks:

- imported recipe rows exist
- `embedding` is populated
- `ingredient_embedding` is populated
- source category / area coverage
- dish-type and goal-tag coverage
- compatibility ranking returns ingredient-overlap recommendations from the imported set

## What success looks like

For a good import run:

- imported recipes show source image, source name, source URL, source category, and source area
- recipes have ingredient rows in the app
- imported recipes appear in planner recommendations
- `npm run import:verify` passes

## Recommended rollout order

1. `Chicken`, `Beef`, `Seafood`, `Vegetarian`
2. selected areas that give variety
3. broader batch once recommendation quality looks right

Do not start with the whole catalog unless the small batch looks clean in the app.

## Current limitations

The importer does not create real retailer SKU data.

That means:

- recipe browsing
- recipe detail
- embeddings
- compatibility ranking
- plan completion

all work after import, but package-fit and grocery precision improve further once you add better SKU coverage.

## Main commands

```bash
npm run import:themealdb -- --category Chicken --limit 10
npm run import:verify
```
