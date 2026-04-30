# ZeroShelf MVP Production Readiness Report (2026-04-30)

This report is based on live Supabase inspection of project `qmfgopwpwhsutrnxtoof` plus local repo tooling verification in `C:\Users\tommy\OneDrive\Desktop\LakefrontStudios\ZeroShelf`.

## Snapshot Of What Exists

### Catalog

- `catalog.recipes`: 223 rows, 223 selectable
- `catalog.recipe_contents`: 219 hosted snapshots
- `catalog.recipe_ingredients`: 2,606 rows
- `catalog.normalized_ingredients`: 505 rows
- `ops.recipe_embedding_jobs`: 223 rows, all `completed`

### Planning Runtime Tables

- Planner runtime tables exist (`planner.*`) but have 0 rows, which is expected pre-MVP (no real users yet).

## Known Catalog Issues To Fix Before MVP

There are 4 incomplete / manual seed recipes that are currently selectable but have missing image/content/quality fields:

- Chicken Taco Bowls
- Skillet Chicken Enchiladas
- Tortilla Soup
- Turkey Chili

MVP action: either complete these rows (hosted snapshot + image + quality score) or set `catalog.recipes.is_selectable=false` for them.

## Ingredient / Grocery Data Reality Check

The recipe layer is in good shape, but the grocery/package layer is not filled enough to support a strong "no stranded ingredients" pitch:

- `catalog.retail_skus`: 9 rows (far too low for meaningful packaging / unit math)
- Many `catalog.normalized_ingredients` rows have `ingredient_family` and/or `package_unit_kind` missing.

MVP action: decide what MVP means here:

- Option A (fast MVP): keep grocery list as ingredient-name + quantity text, and treat "no leftovers" as a recommendation / minimization goal (not a strict guarantee).
- Option B (strong MVP): ingest SKU/package metadata for a meaningful slice of ingredients (at least the top 200-400 ingredients by frequency across the 1000 recipe set).

## Supabase Advisors (Hardening Work)

Security and performance advisors flagged:

- Functions with mutable `search_path` (security hardening needed)
- Extensions installed in `public` (`vector`, `pg_net`, `pg_trgm`)
- Auth hardening (leaked password protection; MFA options)
- Several unindexed foreign keys in `planner.*`
- RLS init-plan performance guidance (use `(select auth.uid())` pattern in policies)

MVP action: treat these as a "pre-launch checklist" and close the high-risk ones first (search_path + auth hardening).

## Ops Schema Exposure (Importer Tooling)

Importer verification relies on `ops.recipe_import_runs` / `ops.recipe_import_run_items`.

Local repo config currently exposes only `public`, `catalog`, `planner`, `billing` via PostgREST; this causes `scripts/verify-recipe-import.mjs` to fail with `Invalid schema: ops`.

Repo change made:

- `supabase/config.toml` now includes `ops` in `[api].schemas`.

Human action required:

- Run `supabase config push` from this repo to apply that change to the hosted project (review it first, because it updates project config).

## Tooling Verification

Local verification lane succeeded:

- `npm run verify` passes (typecheck + eslint + unit tests).

Notes:

- Supabase CLI on this machine is `2.78.1` (does not support `supabase db query`), so live SQL inspection was done through Supabase MCP `execute_sql`.

## Practical MVP Checklist

1. Catalog quality
   - Fix or hide the 4 incomplete recipes.
   - Import/scrape up to ~1000 high quality recipes with full hosted snapshots.

2. Ingredient packaging stance
   - Decide whether MVP requires SKU/package math.
   - If yes, pick a source (Open Food Facts + optional USDA FoodData Central) and ingest package metadata for the common ingredient set.

3. Security hardening
   - Fix mutable `search_path` warnings for user-facing functions/RPCs.
   - Enable leaked password protection.
   - Review MFA settings.

4. PostgREST schema exposure
   - Push config to ensure `ops` is accessible for importer verification (or change verifier to not depend on `ops`).

## Recipe Sourcing (Replacing TheMealDB)

If TheMealDB quality is not acceptable, the next practical step is to scrape sources that already publish Schema.org `Recipe` JSON-LD and/or have discoverable endpoints.

Approaches that work well in practice:

- Sitemap-driven ingestion: pull URLs from `sitemap.xml`, fetch HTML, parse JSON-LD recipe blocks.
- WordPress REST ingestion: many sites expose `wp-json` endpoints that list post URLs; fetch those URLs and then parse JSON-LD.

Repo artifact created:

- `scripts/import-scraped-recipes.mjs` supports `--sitemap`, `--url-file`, and `--wp-base` modes.

Operational note:

- Only scrape sources you have permission to use in production. For many publishers, you will need explicit permission or a licensed feed.
