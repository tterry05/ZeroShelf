# Recipe Import Runbook

This is the current import path for ZeroShelf.

The primary source is now **Punchfork** for quality discovery, followed by a **publisher-page scrape** to build hosted recipe snapshots inside ZeroShelf.

## Why this is the primary path

Punchfork gives us the missing quality layer:

- a `rating` field on a `1-100` scale
- `top` and `trending` sort modes
- publisher attribution and canonical source URLs
- cleaner recipe discovery than TheMealDB

The publisher scrape gives us the missing product layer:

- hosted ingredient lists
- hosted step-by-step instructions when `schema.org/Recipe` markup is present
- source-page aggregate rating and review count when available
- a ZeroShelf recipe page that does not force an immediate link-out

## What the importer does

`npm run import:punchfork` now does all of this:

- queries Punchfork with curated discovery intents like `high protein chicken dinner`, `meal prep chicken bowls`, and `budget dinner`
- keeps only recipes above the configured quality threshold
- fetches the original publisher page
- extracts `schema.org/Recipe` JSON-LD when present
- builds a hosted snapshot:
  - summary
  - ingredient list
  - instructions
  - yield
  - time
  - author
  - source-page rating
- runs the deployed `recipe-source-normalize` Edge Function for tag shaping
- upserts:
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
PUNCHFORK_API_KEY=your-punchfork-api-key
```

Optional:

```env
ZERO_SHELF_IMPORT_USER_AGENT=ZeroShelfImportBot/1.0 (+https://zeroshelf.app/imports)
```

Notes:

- Gemini is not called from the local script directly.
- The importer relies on deployed Supabase Edge Functions, so your Supabase project must already have the Gemini secrets set.
- The importer no longer brute-forces `recipe-embedding` per recipe. It enqueues jobs and drains them through the queue worker.
- Punchfork is the quality/discovery feed. The hosted recipe page still depends on what the original publisher exposes in structured markup.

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

Do a small, real batch first:

```bash
npm run import:punchfork -- --limit 12 --per-query-limit 6 --min-rating 82
```

That gives you:

- a strict quality bar
- a manageable batch for UI review
- early visibility into how much hosted content the scrape is actually finding
- a safe queue drain after import instead of immediate per-row embedding calls

## Dry run

If you want to validate the rated-source query path and scrape path without writing anything:

```bash
npm run import:punchfork -- --limit 6 --per-query-limit 4 --dry-run --skip-ai
```

This does not write to Supabase.

## Useful flags

### Import one custom query

```bash
npm run import:punchfork -- --query "high protein salmon dinner" --limit 10
```

### Raise or lower the quality bar

```bash
npm run import:punchfork -- --min-rating 85
```

### Keep the scrape off for a quick source-only pass

```bash
npm run import:punchfork -- --skip-scrape
```

Only use this if you are debugging Punchfork ingestion. The hosted recipe page quality will be weaker.

### Skip Gemini normalization

```bash
npm run import:punchfork -- --limit 10 --skip-ai
```

Only use this if Gemini is temporarily unavailable. The import still works, but browse tags will be weaker.

### Skip embedding backfill

```bash
npm run import:punchfork -- --limit 10 --skip-embeddings
```

Only use this if you want to import first and drain the embedding queue later.

### Import now but leave the queue alone

```bash
npm run import:punchfork -- --limit 10 --no-drain-embeddings
```

Use this when:

- you want the DB triggers to queue all recipes first
- you want the scheduled worker to handle them in the background
- you want to run a separate manual drain later

### Reduce rate pressure on source sites

```bash
npm run import:punchfork -- --concurrency 1
```

## Verification

After a real import run:

```bash
npm run import:verify -- --source-key punchfork
```

Or target a specific run:

```bash
npm run import:verify -- --source-key punchfork --run-id YOUR_RUN_ID
```

What the verifier checks:

- imported recipe rows exist
- `embedding` is populated
- `ingredient_embedding` is populated
- source category / area coverage
- dish-type and goal-tag coverage
- quality score coverage
- hosted snapshot coverage
- hosted instruction coverage
- compatibility ranking returns ingredient-overlap recommendations from the imported set

If you imported with `--no-drain-embeddings`, run the queue worker first or expect the embedding checks to fail.

## What success looks like

For a good import run:

- recipe cards show a quality signal
- recipe detail pages can show hosted instructions for a meaningful share of imports
- recipes still have original publisher attribution and external fallback links
- imported recipes appear in planner recommendations
- the queue drain stops cleanly once it hits Gemini limits instead of pushing into 429s
- `npm run import:verify -- --source-key punchfork` passes

## What to review manually after import

1. Open planner recommendations and confirm the cards feel like real meals people would actually pick.
2. Open several recipe detail pages and check:
   - `Recipe Quality`
   - hosted vs fallback state
   - publisher attribution
   - instruction readability
3. Confirm `high-protein`, `meal-prep`, `budget`, and other goal tags actually match the recipe.
4. Report any broken publisher pages from the app and make sure the source-reporting flow still works.

## Current limitations

- Hosted instructions depend on source-page structured markup quality.
- Some publishers expose ingredients clearly but weak or incomplete instructions.
- We still need a publisher-review policy before doing very large imports.
- Very large imports can span multiple minutes or multiple days because the embedding queue respects Gemini limits.
- TheMealDB importer still exists, but it is now a fallback path, not the recommended source.

## Main commands

```bash
npm run import:punchfork -- --limit 12 --per-query-limit 6 --min-rating 82
npm run import:punchfork -- --limit 12 --per-query-limit 6 --min-rating 82 --no-drain-embeddings
node scripts/process-embedding-queue.mjs
npm run import:verify -- --source-key punchfork
```
