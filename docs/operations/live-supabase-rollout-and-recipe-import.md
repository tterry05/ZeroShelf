# ZeroShelf Live Supabase Rollout And Recipe Import

Current note:

- this document contains the live rollout details and older bootstrap notes
- the current free-source import path is documented in [recipe-import-runbook.md](</C:/Users/tommy/OneDrive/Desktop/LakefrontStudios/ZeroShelf/docs/operations/recipe-import-runbook.md>)
- use the TheMealDB importer for catalog loading; Punchfork is no longer the recommended path because it is too expensive for this phase

## Current live state

The linked Supabase project is:

- project ref: `qmfgopwpwhsutrnxtoof`
- project URL: `https://qmfgopwpwhsutrnxtoof.supabase.co`

What is already live:

- all current database migrations are applied
- the ZeroShelf seed catalog is loaded
- current Edge Functions are deployed
- stale older functions were pruned from the project
- the runtime index pass is applied

Applied migrations:

- `20260426220000_initial.sql`
- `20260427211858_app_live_support.sql`
- `20260428002931_security_hardening.sql`
- `20260428004004_add_runtime_query_indexes.sql`

Live functions now on the project:

- `parse-inventory`
- `process-embedding-queue`
- `query-embedding`
- `recipe-embedding`
- `recipe-explanation`
- `recipe-source-normalize`
- `report-recipe-source`
- `request-plan-completion`

## Important blockers still remaining

The deployment is up, but live AI/search behavior is not fully testable yet because the project and local env still need real values and auth settings.

You still need to do these:

1. Replace the placeholder values in local `.env`.
2. Replace the placeholder Supabase secrets that were synced from local `.env`, especially `GEMINI_API_KEY`.
3. Enable anonymous auth in Supabase.
4. Configure Google auth in Supabase.
5. Set the database settings used by the embedding queue worker and cron trigger.
6. Run an embedding backfill for recipes that already exist in the catalog.

## What I pushed

### Database

The full schema and RLS model are live.

The additional runtime index pass is also live. That pass added indexes for:

- vector search support already using HNSW on `catalog.recipes.embedding`
- ingredient fuzzy matching on `catalog.normalized_ingredients.display_name` using `pg_trgm`
- SKU lookup on `catalog.retail_skus.normalized_ingredient_id`
- inventory reads on `planner.inventory_snapshots` and `planner.inventory_items`
- draft reads on `planner.plan_drafts`, `planner.plan_draft_recipes`, `planner.draft_recommendations`
- completion lookups on `planner.completion_requests`
- plan reads on `planner.finished_plans`, `planner.plan_recipes`, `planner.plan_blocks`, `planner.plan_tasks`
- grocery reads on `planner.grocery_list_items`
- ops reads on `ops.recipe_source_reports` and `ops.recipe_source_checks`

### Functions

The remote project now only contains the current repo’s function set.

`query-embedding` was also adjusted so it can be tested with either:

- a real signed-in user session
- a verified service-role JWT for admin smoke testing

That lets you test search even before anonymous auth is enabled.

## Manual steps you need to take now

### 1. Fix local `.env`

Your current local `.env` still contains placeholder values such as:

- `https://your-project.supabase.co`
- `your-publishable-key`
- `your-service-role-key`
- `your-gemini-api-key`

Update it to the real project values.

Use this project URL:

- `https://qmfgopwpwhsutrnxtoof.supabase.co`

And set the real values for:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_PROJECT_REF`
- `GEMINI_API_KEY`
- `GEMINI_PRIMARY_MODEL`
- `GEMINI_BACKGROUND_MODEL`
- `GEMINI_EMBEDDING_MODEL`
- `GEMINI_EMBEDDING_DIMENSIONS`
- RevenueCat and Resend values if you plan to test those flows

Also remove or stop relying on old local vars that no longer match the app:

- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `EXPO_PUBLIC_PREMIUM_CHECKOUT_URL`

### 2. Replace project secrets with real values

I synced function secrets from local `.env`, and that file currently contains placeholder values. Replace them immediately.

Minimum required command:

```bash
supabase secrets set \
  GEMINI_API_KEY=YOUR_REAL_GEMINI_KEY \
  GEMINI_PRIMARY_MODEL=gemini-3-flash-preview \
  GEMINI_BACKGROUND_MODEL=gemini-3.1-flash-lite-preview \
  GEMINI_EMBEDDING_MODEL=gemini-embedding-2 \
  GEMINI_EMBEDDING_DIMENSIONS=768
```

If you want to sync additional real server secrets at the same time:

```bash
supabase secrets set \
  RESEND_API_KEY=... \
  RESEND_FROM_EMAIL=... \
  REVENUECAT_SECRET_API_KEY=... \
  REVENUECAT_WEBHOOK_SECRET=...
```

### 3. Enable anonymous auth

The live project currently rejects anonymous sign-in. That blocks:

- guest mode in the app
- publishable-key semantic smoke tests

In Supabase Dashboard:

1. Go to `Authentication`
2. Open `Providers`
3. Enable `Anonymous Sign-Ins`

### 4. Configure Google auth

In Supabase Dashboard:

1. Go to `Authentication`
2. Open `Providers`
3. Enable `Google`
4. Add your Android/iOS client credentials
5. Add the mobile redirect scheme:
   `zeroshelf://`

### 5. Configure the queue worker trigger path

The recipe triggers no longer call the embedding function directly.

They only enqueue rows in `ops.recipe_embedding_jobs`.

To actually drain the queue on a schedule, the database needs one worker URL and one bearer token. The new migration supports either:

- database settings, or
- Supabase Vault secrets

Recommended SQL editor setup:

```sql
alter database postgres
set app.settings.recipe_embedding_queue_worker_url = 'https://qmfgopwpwhsutrnxtoof.supabase.co/functions/v1/process-embedding-queue';

alter database postgres
set app.settings.service_token = 'YOUR_SUPABASE_SERVICE_ROLE_SECRET';

alter database postgres
set app.settings.gemini_embedding_requests_per_day = '1000';

alter database postgres
set app.settings.gemini_embedding_requests_per_minute = '100';

alter database postgres
set app.settings.gemini_embedding_tokens_per_minute = '30000';
```

Or store the URL / token in Vault instead:

```sql
select vault.create_secret(
  'https://qmfgopwpwhsutrnxtoof.supabase.co/functions/v1/process-embedding-queue',
  'recipe_embedding_queue_worker_url'
);

select vault.create_secret(
  'YOUR_SUPABASE_SERVICE_ROLE_SECRET',
  'service_role_key'
);
```

Then schedule the queue worker:

```sql
select ops.schedule_recipe_embedding_queue_worker('* * * * *');
```

Important:

- use the same exact value your Edge Functions see as `SUPABASE_SERVICE_ROLE_KEY`
- on newer projects this is usually the `sb_secret_...` key, not the old legacy JWT
- the worker consumes the queue under the configured Gemini caps instead of embedding immediately from the trigger
- each recipe currently costs `1` Gemini embedding request because recipe and ingredient vectors are generated in one batch embedding call

### 6. Backfill recipe embeddings

Existing recipes will not gain embeddings until the queue worker runs.

You now have two safe backfill paths:

1. touch or re-import rows so the triggers enqueue them, then let cron drain the queue
2. run the queue worker manually:

```bash
node scripts/process-embedding-queue.mjs
```

Do not assume vector search is ready until the queue is mostly drained and embeddings are populated.

### 7. Verify after setup

Run these after the real values are in place:

```bash
npm run verify
npx expo-doctor@latest
npm run semantic-search:smoke
```

Expected result:

- all repo checks pass
- semantic smoke test returns top recipe matches from the seed catalog
- the embedding queue drains without exceeding Gemini limits

## Recommended open recipe source

Use **TheMealDB** as the initial bootstrap source.

Why:

- official free recipe API
- crowd-sourced recipe catalog
- images included
- category and area included
- ingredient and measure pairs included
- source URLs often included
- simple enough to ingest quickly into the ZeroShelf schema

Official references:

- home: `https://www.themealdb.com/index.php`
- API docs: `https://www.themealdb.com/api.php`
- terms: `https://www.themealdb.com/terms_of_use.php`

### Why TheMealDB is good enough for phase 1

It does not solve ZeroShelf’s final normalization problem by itself, but it gives you enough source structure to fill:

- `source_name`
- `source_url`
- `title`
- `image_url`
- `source_category`
- `source_area`
- raw ingredient lines

That is enough to:

- render recipe cards and detail screens
- keep external recipe handoff intact
- derive dish and goal tags
- normalize ingredients with Gemini
- generate embeddings

### Known limitations

You should treat TheMealDB as bootstrap catalog input, not as the final truth layer.

Limitations:

- inconsistent ingredient measures
- sparse nutrition data
- not every meal has a strong external `strSource`
- not enough package-aware structure on its own

That is acceptable because ZeroShelf already expects a normalization pipeline.

## Suggested mapping from TheMealDB to ZeroShelf

### Source layer

Map TheMealDB source fields like this:

- `strMeal` -> `catalog.recipes.title`
- `strCategory` -> `catalog.recipes.source_category`
- `strArea` -> `catalog.recipes.source_area`
- `strMealThumb` -> `catalog.recipes.image_url`
- `strSource` -> preferred `catalog.recipes.source_url`

If `strSource` is missing:

- either use the TheMealDB recipe page as the external handoff URL
- or ingest the meal but mark `is_selectable = false` until reviewed

### Ingredient layer

TheMealDB uses paired ingredient/measure fields like:

- `strIngredient1..20`
- `strMeasure1..20`

For each non-empty ingredient:

1. create a raw source ingredient row in staging
2. create `raw_text` as `<measure> <ingredient>`
3. send the line through Gemini structured normalization
4. match or create `catalog.normalized_ingredients`
5. store:
   - `quantity_value`
   - `quantity_unit`
   - `normalized_quantity_base`
   - `normalized_base_unit`

### Tags and browse categories

Keep both source-driven and derived tags.

Store:

- `source_category`
- `source_area`
- `dish_type_tags`
- `goal_tags`

Recommended initial `goal_tags` set:

- `high-protein`
- `meal-prep`
- `quick`
- `budget`
- `family-friendly`
- `comfort`
- `light`
- `vegetarian`
- `one-pan`
- `soup-stew`

Use deterministic heuristics first, then Gemini structured output to refine.

Examples:

- chicken bowls, turkey chili -> `high-protein`
- high serving count and reheatable dishes -> `meal-prep`
- total time <= 30 -> `quick`
- beans, rice, pasta, ground meat staples -> `budget`

## Import workflow I recommend

### Phase 1: staging ingest

Create staging tables, for example:

- `staging.themealdb_meals_raw`
- `staging.themealdb_ingredients_raw`
- `staging.recipe_import_runs`

Do not write directly into the production catalog first.

### Phase 2: normalize

For each raw meal:

1. choose canonical `source_url`
2. derive recipe summary
3. normalize ingredients
4. infer:
   - `meal_role`
   - `dish_type_tags`
   - `goal_tags`
   - `batch_friendly`
   - `meal_prep_score`
   - `max_repeat_uses`

### Phase 3: upsert ZeroShelf catalog

Upsert into:

- `catalog.recipe_sources`
- `catalog.normalized_ingredients`
- `catalog.recipes`
- `catalog.recipe_ingredients`

### Phase 4: embeddings

After recipe rows exist:

1. backfill missing recipe embeddings
2. verify `catalog.recipes.embedding is not null` for imported recipes
3. run semantic smoke checks against real queries

### Phase 5: QA

For every imported batch:

- ensure every visible recipe has a usable `source_url`
- ensure every visible recipe has at least one ingredient row
- ensure every visible recipe has category/goal tags
- verify search returns expected neighbors
- verify plan completion still works on imported content

## Agent prompts to use next

### Prompt 1: build TheMealDB staging import

```text
Review the current ZeroShelf Supabase schema and build a staging import pipeline for TheMealDB.

Requirements:
- Do not write directly into catalog tables first.
- Create staging tables for raw meal payloads, raw ingredient pairs, and import run tracking.
- Fetch from TheMealDB official API.
- Preserve source IDs and raw JSON.
- Keep the write path idempotent.
- Use migrations and repo-local scripts only.
- Add a small CLI script that can import one category, one area, or the full bootstrap catalog.

Deliver:
- SQL migration(s)
- import script(s)
- a short operator README
```

### Prompt 2: normalize imported recipes into ZeroShelf shape

```text
Using the staged TheMealDB data, build the normalization pipeline into ZeroShelf catalog tables.

Requirements:
- Map raw meals into catalog.recipe_sources, catalog.recipes, and catalog.recipe_ingredients.
- Use Gemini structured output only for normalization and tag inference.
- Keep recipe titles, images, source_category, source_area, and external source_url.
- Derive dish_type_tags and goal_tags for browse/filter UX.
- Handle missing source URLs by either routing to TheMealDB page or marking recipes non-selectable.
- Make the process idempotent and safe to rerun.

Deliver:
- migration(s) if needed
- normalization script(s) or function(s)
- exact field mapping notes
```

### Prompt 3: ingredient normalization and package-aware enrichment

```text
Build the ingredient normalization pass for imported recipes.

Requirements:
- Parse ingredient/measure pairs into raw_text, quantity_value, quantity_unit, normalized_quantity_base, and normalized_base_unit.
- Match existing catalog.normalized_ingredients when possible.
- Create new normalized ingredients when no good match exists.
- Preserve auditability by storing raw source values.
- Add default ingredient family and package_unit_kind where possible.
- Do not invent retail SKU data; leave SKU enrichment as a separate pass when source data is unavailable.

Deliver:
- script(s) or function(s)
- matching rules
- conflict handling rules
```

### Prompt 4: embedding backfill and semantic QA

```text
Build the recipe embedding backfill and semantic QA workflow for ZeroShelf.

Requirements:
- Backfill embeddings for all catalog.recipes where embedding is null.
- Use the existing queue worker and shared embedding logic, not one direct call per row.
- Add resumable batching.
- Add a report that counts embedded vs non-embedded recipes.
- Add semantic QA queries that confirm expected nearest-neighbor matches.
- Prefer service-role admin execution for QA, but also support anonymous-user QA when anonymous auth is enabled.

Deliver:
- backfill script
- QA script
- operator instructions
```

### Prompt 5: import tags for browse UX

```text
Improve ZeroShelf recipe browse metadata for the mobile app.

Requirements:
- Expand goal_tags and dish_type_tags coverage for imported recipes.
- Focus on tags users actually browse by:
  high-protein, meal-prep, quick, budget, family-friendly, comfort, light, vegetarian, one-pan, soup-stew.
- Keep source_category and source_area as separate first-class metadata.
- Prefer deterministic tagging rules first, then Gemini structured refinement.
- Document the exact tagging rubric.

Deliver:
- tagging logic
- updated normalization pass
- examples for at least 20 recipes
```

## Final recommended order

Do the next work in this order:

1. replace real project secrets and local env values
2. enable anonymous auth and Google auth
3. set the DB trigger settings for recipe embeddings
4. run an embedding backfill for the seeded recipes
5. confirm `npm run semantic-search:smoke` passes
6. build the TheMealDB staging import
7. build normalization and tag derivation
8. import a small controlled batch first
9. QA semantic search and finished-plan generation
10. only then scale to a larger recipe catalog
