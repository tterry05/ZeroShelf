# Recipe Import Runbook

This runbook is deprecated for MVP if TheMealDB quality is not acceptable. Use `docs/operations/scrape-import-runbook.md` for the scrape-based importer.

The primary source is **TheMealDB**, replacing Punchfork because Punchfork is too expensive for this phase. TheMealDB gives ZeroShelf a free-at-point-of-access API with clear recipe ids, ingredients, measures, images, categories, areas, and instructions.

Production note: TheMealDB's public test key is for development and educational use. Before an app-store release, use a real project/supporter key and keep TheMealDB attribution intact.

## What the importer does

`npm run import` now does all of this:

- fetches candidate recipes from TheMealDB using the provided filters (category, area, ingredient)
- combines filters by intersection when more than one filter is provided
- skips recipes that already exist in the database so we never pull the same recipe twice
- extracts ingredients, parsing fractions, ranges, and normalizes their units
- builds a hosted snapshot:
  - summary
  - ingredient list
  - instructions
  - yield
  - time
- runs the deployed `recipe-source-normalize` Edge Function for tag shaping (goal tags, dish types, meal roles)
- upserts into:
  - `catalog.recipe_sources`
  - `catalog.recipes`
  - `catalog.recipe_contents`
  - `catalog.recipe_ingredients`
  - `catalog.normalized_ingredients`
- lets Postgres triggers queue embedding refresh jobs
- optionally drains the queue through the deployed `process-embedding-queue` function while staying inside the Gemini embedding budget:
  - `1000` requests per day
  - `100` requests per minute
  - `30000` tokens per minute
- each recipe consumes `1` embedding request because the worker batches the recipe-style vector and ingredient-base vector into a single Gemini `batchEmbedContents` call
- writes an import artifact JSON file under `artifacts/recipe-imports/`
- writes import audit rows into:
  - `ops.recipe_import_runs`
  - `ops.recipe_import_run_items`

## Keys you need

Put these in your local `.env`:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Optional:

```env
THEMEALDB_API_KEY=1
```
(By default, TheMealDB uses "1" for the free testing API key).

Notes:

- Gemini is not called from the local script directly.
- The importer relies on deployed Supabase Edge Functions, so your Supabase project must already have the Gemini secrets set.
- The importer enqueues jobs and drains them through the queue worker.

## First-time setup

Run this once after pulling the latest repo changes:

```bash
npm install
npm run db:push -- --include-all --yes
```

The DB push is important because the importer uses:

- `catalog.recipe_contents`
- `ops.recipe_import_runs`
- `ops.recipe_import_run_items`
- the recipe embedding queue tables and quota windows
- the `process-embedding-queue` worker function

## Recommended first run

Do a small, real batch first to grab exactly 10 new entries:

```bash
npm run import -- --limit 10
```

That gives you:

- a manageable batch for UI review
- a safe queue drain after import instead of immediate per-row embedding calls
- exactly 10 new items (the script will skip ones already in the database)

## Dry run

If you want to validate the ingestion path without writing anything:

```bash
npm run import -- --limit 6 --dry-run --skip-ai
```

This does not write to Supabase.

## Useful flags

### Import X specific entries

If you want exactly 5 new recipes, the script will fetch and process candidates, skipping ones we already have, until 5 new recipes are successfully added.

```bash
npm run import -- --limit 5
```

### Import by Ingredient

```bash
npm run import -- --limit 10 --ingredient chicken_breast
```

### Import by Category

```bash
npm run import -- --limit 10 --category Seafood
```

### Import by Area

```bash
npm run import -- --limit 10 --area Canadian
```

### Combine Filters

The filters intersect. This example imports up to 8 new Canadian seafood recipes that are not already in your catalog:

```bash
npm run import -- --limit 8 --category Seafood --area Canadian
```

### Skip Gemini normalization

```bash
npm run import -- --limit 10 --skip-ai
```

Only use this if Gemini is temporarily unavailable. The import still works, but browse tags will be weaker.

### Skip embedding backfill

```bash
npm run import -- --limit 10 --skip-embeddings
```

Only use this if you want to import first and drain the embedding queue later.

### Import now but leave the queue alone

```bash
npm run import -- --limit 10 --no-drain-embeddings
```

Use this when:

- you want the DB triggers to queue all recipes first
- you want the scheduled worker to handle them in the background
- you want to run a separate manual drain later

## Verification

After a real import run:

```bash
npm run import:verify -- --source-key themealdb
```

What the verifier checks:

- imported recipe rows exist
- `embedding` is populated
- `ingredient_embedding` is populated
- compatibility ranking returns ingredient-overlap recommendations from the imported set

If you imported with `--no-drain-embeddings`, run the queue worker first or expect the embedding checks to fail.

## What success looks like

For a good import run:

- recipe detail pages show hosted instructions
- imported recipes appear in planner recommendations
- the queue drain stops cleanly once it hits Gemini limits instead of pushing into 429s
- `npm run import:verify -- --source-key themealdb` passes

## Main commands

```bash
npm run import -- --limit 10 --category Seafood
npm run import -- --limit 10 --ingredient chicken_breast
node scripts/process-embedding-queue.mjs
npm run import:verify -- --source-key themealdb
```
