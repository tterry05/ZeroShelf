# Scrape Import Runbook

This is the scrape-based recipe import path for ZeroShelf. It replaces TheMealDB when catalog quality is not acceptable.

The importer works by discovering recipe URLs (sitemap, WordPress REST, or file list), fetching the HTML, extracting Schema.org `Recipe` JSON-LD, and mapping it into the existing ZeroShelf catalog schema.

## What It Imports

Writes into:

- `catalog.recipe_sources`
- `catalog.recipes`
- `catalog.recipe_contents`
- `catalog.recipe_ingredients`
- `catalog.normalized_ingredients` (created on demand)

Then Postgres triggers enqueue embedding refresh jobs in:

- `ops.recipe_embedding_jobs`

## Inputs (Discovery Modes)

### 1. Sitemap

Use when the site publishes a `sitemap.xml` with recipe URLs.

```bash
npm run import:scrape -- --sitemap https://example.com/sitemap.xml --limit 25 --dry-run
npm run import:scrape -- --sitemap https://example.com/sitemap.xml --limit 50 --concurrency 3
```

### 2. WordPress REST (Reverse-Engineered API)

Use when the site is WordPress and exposes `wp-json`.

This mode discovers post URLs from the WordPress REST API, then scrapes JSON-LD from each page.

```bash
npm run import:scrape -- --wp-base https://example.com --wp-pages 3 --limit 50 --dry-run
npm run import:scrape -- --wp-base https://example.com --wp-pages 5 --limit 200 --concurrency 3
```

Advanced:

- `--wp-route` defaults to `wp/v2/posts`. Some recipe sites use custom routes; you can override it.

### 3. URL File

Use when you already have a curated list of URLs.

Create a file like `artifacts/recipe-imports/urls.txt`:

```text
# One URL per line
https://example.com/recipes/chicken-soup
https://example.com/recipes/pasta-salad
```

Run:

```bash
npm run import:scrape -- --url-file artifacts/recipe-imports/urls.txt --limit 100 --concurrency 3
```

## Options

- `--source-name` and `--source-key` control how the ingestion is labeled in `raw_schema` / `content_source`.
- `--skip-ai` skips the `recipe-source-normalize` function and keeps tags weaker.
- `--dry-run` fetches and parses without writing to Supabase.
- `--user-agent` lets you set a compliant UA string if the site requires one.

## Env Vars

```env
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-jwt>
```

## What Success Looks Like

- Recipes have a hosted snapshot (`catalog.recipe_contents.content_status='hosted_snapshot'`)
- Each recipe has at least 3 ingredient rows
- Embeddings can be drained by the deployed queue worker after ingestion

## Image Cache

Recipe hero images are now cached in Supabase Storage and the app prefers `catalog.recipes.cached_image_url` when present.

## Notes

- Only ingest sources you have permission to use in production.
- JSON-LD coverage varies by publisher. The importer will skip pages that do not expose a usable Schema.org `Recipe`.
