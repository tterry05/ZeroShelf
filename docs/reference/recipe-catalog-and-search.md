# Recipe Catalog And Semantic Search Plan

This is the plan for getting ZeroShelf from the current seeded demo catalog to a real recipe base that supports the existing UX.

Current note:

- Punchfork is no longer the preferred path because it is too expensive for this phase
- the current preferred path is `TheMealDB API import + hosted snapshots stored in ZeroShelf`

## Source decision

### Recommended first source

Use **TheMealDB** for the first import pass and store a hosted recipe snapshot in ZeroShelf from the official API response.

Why:

- free at point of access for development and educational use
- official JSON API with stable recipe ids, images, ingredients, measures, categories, areas, and instructions
- no publisher-page scraping required
- clean handoff into ZeroShelf-hosted recipe instructions and grocery-aware ingredient normalization
- enough category, area, and main-ingredient filters to drive controlled catalog batches

Known limits:

- the free test key is not the right production key for an app-store release; use a project key or supporter key before publishing
- the catalog is smaller than paid recipe feeds
- it has no external rating signal, so ZeroShelf stores a clearly labeled heuristic quality score for sorting only

### Removed source

Do not use **Punchfork** for the default import path now.

Why:

- the cost does not fit this phase
- the app needs a repeatable import path that can be run manually with `--limit`
- ZeroShelf now treats the local TheMealDB importer as the only catalog loading command

### Why not use Edamam as the base mirrored catalog

Edamam is useful for search and analysis, but it is a poor fit for the first mirrored ZeroShelf catalog because its public recipe-search product is restrictive about caching and building a reusable copy of the dataset.

That matters because ZeroShelf needs:

- a stored recipe catalog
- embeddings persisted in Postgres
- repeatable semantic search
- stable external source tracking

Edamam is still useful later for enrichment or nutrition analysis, but not as the first mirrored source of truth.

## What the app needs on each recipe

The current mobile app and planner logic need every imported recipe to support these fields:

- `title`
- `summary`
- `source_name`
- `source_url`
- `image_url`
- `source_category`
- `source_area`
- `meal_role`
- `servings_default`
- `prep_time_minutes`
- `cook_time_minutes`
- `total_time_minutes`
- `cuisine_tags`
- `dietary_tags`
- `dish_type_tags`
- `goal_tags`
- `max_repeat_uses`
- ingredient rows with raw text plus normalized fields when possible

The new category surfaces now supported in the app are:

- `source_category`
- `source_area`
- `dish_type_tags`
- `goal_tags`

`goal_tags` are the user-facing browse intents:

- `high-protein`
- `muscle-gain`
- `meal-prep`
- `quick`
- `budget`
- `family-friendly`
- `fiber-forward`
- `lower-carb`

## Import rules

### Accept a recipe only if

- it has a non-empty title
- it has at least 3 ingredients
- it has an image
- it has a usable external source URL

### Quarantine a recipe if

- the source URL is missing
- the ingredient list is mostly empty
- the recipe is clearly dessert-only and you do not want dessert in the selectable catalog
- the import cannot infer basic meal role or timing safely

## Planned import flow

### Step 1. Pull source records

Use TheMealDB endpoints to pull:

- categories
- areas
- meal ids
- full meal detail records

Preferred path:

1. enumerate meal ids
2. fetch full detail per recipe
3. save the raw response snapshot for replay/debugging

### Step 2. Map source data into ZeroShelf fields

Suggested mapping from TheMealDB:

- `strMeal` -> `title`
- `strCategory` -> `source_category`
- `strArea` -> `source_area`
- `strMealThumb` -> `image_url`
- `strSource` -> `source_url`
- `strYoutube` -> optional future support only
- `strInstructions` -> source-analysis input, not primary UI destination
- `strIngredient1..20` + `strMeasure1..20` -> `recipe_ingredients`

Important:

- if `strSource` is blank, do not publish the recipe into the main selectable catalog
- either skip it or keep it in a review queue

## Category and goal-tag enrichment

The source category and area should come directly from source data when present.

The other browsing labels should be generated conservatively:

- `dish_type_tags`
- `goal_tags`
- `meal_role`
- possibly parts of `dietary_tags`

Use Gemini through the existing normalization contract, but keep it bounded:

- no free-form marketing copy
- no invented macros
- no invented timing
- no invented equipment
- empty arrays are acceptable when evidence is weak

Examples:

- chicken bowls with repeatable servings -> `meal-prep`, maybe `high-protein`, `bowl`
- turkey chili -> `meal-prep`, `budget`, `main-course`, `stew`
- quick skillet pasta -> `quick`, `main-course`, maybe `family-friendly`

## Normalization pass

After import mapping:

1. canonicalize ingredient names
2. upsert `catalog.normalized_ingredients`
3. connect recipe ingredients to normalized ingredient ids when confidence is good
4. leave the ingredient unlinked rather than forcing a bad match

The app can still render from raw ingredient text, but package-aware grocery quality improves significantly once normalized links exist.

## Embedding pipeline

The current repo already has the correct automation shape:

1. insert or update recipes
2. Postgres trigger enqueues embedding refresh work
3. Edge Function calls Gemini embeddings
4. vectors are stored on `catalog.recipes` in two columns:
   - `embedding` for recipe style / browse intent
   - `ingredient_embedding` for grocery-base similarity
5. `rank_recipe_candidates` combines both spaces with deterministic scoring for ingredient reuse, complementary variety, and package fit

Keep one embedding model across the whole catalog, but use two differently formatted inputs for two retrieval purposes.

## Search validation

### Current smoke script

The repo now includes:

```bash
npm run import:verify
```

What it does:

- calls `query-embedding`
- calls the vector search path
- asserts expected titles appear in top results

The current canned checks assume the seeded sample catalog.

### After real import

Replace or extend the smoke queries with real catalog anchors such as:

- `"protein meal prep chicken bowl"`
- `"easy family pasta dinner"`
- `"ground turkey batch dinner"`
- `"mexican soup with tortillas"`

Acceptance criteria for the first live catalog:

- every imported selectable recipe has a non-null `embedding`
- every imported selectable recipe has a non-null `ingredient_embedding`
- `embedding_updated_at` is populated
- `ingredient_embedding_updated_at` is populated
- `rank_recipe_candidates` returns active recipes only
- the top 5 results for a targeted query include at least 1 obvious semantic hit
- compatibility search can return recipes that share core ingredients without collapsing into near-duplicate dish types

## First implementation sequence

1. discover recipe URLs from a permitted source
2. fetch pages and extract `schema.org/Recipe` JSON-LD
3. map them into `recipe_sources`, `recipes`, and `recipe_ingredients`
4. enrich `dish_type_tags`, `goal_tags`, and `meal_role`
5. normalize ingredients where confidence is acceptable
6. let embedding triggers run
7. verify the import and embedding queue state
8. manually inspect top-match behavior in the planner UI

## What to build next

The repo still needs an actual importer. The active implementation is:

- `scripts/import-scraped-recipes.mjs`

Responsibilities:

- discover recipe URLs from sitemap, WordPress REST, or a curated URL file
- fetch source records
- transform fields into ZeroShelf shape
- reject low-quality records
- write an import report
- upsert through the Supabase service role

Also add:

- an import ledger table later if you want resumable imports
- a review queue for recipes missing `source_url`

## Future source strategy

If the first catalog is too small, the next step should be a richer licensed recipe source, not a looser scraping pass.

Practical progression:

1. TheMealDB for bootstrap
2. private curated imports you trust
3. paid/licensed expansion source if catalog breadth becomes the bottleneck
4. optional Edamam enrichment for nutrition-style analysis only

## Source links

- TheMealDB API: https://www.themealdb.com/api.php
- TheMealDB site stats: https://www.themealdb.com/index.php
- Edamam recipe product: https://developer.edamam.com/edamam-recipe-api
- Gemini embeddings: https://ai.google.dev/gemini-api/docs/embeddings
- Supabase automatic embeddings: https://supabase.com/docs/guides/ai/automatic-embeddings
- Supabase semantic search example: https://supabase.com/docs/guides/functions/examples/semantic-search
