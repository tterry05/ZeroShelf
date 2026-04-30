# Scrape Sources (Top 5) + Automation

ZeroShelf’s scraper importer (`npm run import:scrape`) works best when a publisher exposes Schema.org `Recipe` JSON-LD (ingredients + instructions + timings) and has a stable URL discovery mechanism (sitemaps or WordPress REST).

This file documents a pragmatic short list of sources to start with, plus how to automate ingestion using the repo scripts.

## Best 5 Starter Sources (Quality + Scrapeability)

These are recommended because they commonly publish structured recipe markup and have stable discovery endpoints. You still need to ensure you have permission to ingest for production use.

1. Budget Bytes
   - Discovery: sitemap / WordPress style URLs
   - Strength: weeknight-friendly recipes, consistent structure

2. Cookie and Kate
   - Discovery: WordPress REST + recipe index pages
   - Strength: strong vegetarian catalog, consistent tagging potential

3. Simply Recipes
   - Discovery: sitemap
   - Strength: broad mainstream catalog

4. Serious Eats
   - Discovery: sitemap
   - Strength: higher-quality technique-driven recipes

5. BBC Good Food
   - Discovery: sitemap
   - Strength: large catalog, category breadth

Important: treat this as an ops list, not a licensing statement. Before shipping an app-store build, confirm the ingestion is compliant (publisher permission, robots, ToS).

## Automation Approach

### Option A: Run Each Source Manually

This is the fastest way to validate output quality.

Example:

```bash
npm run import:scrape -- --sitemap <sitemap-url> --limit 50 --concurrency 3 --source-name "<Publisher>" --source-key "<key>"
```

### Option B: Config-Driven Multi-Source Runner

Use:

- `scripts/scrape-sources.config.json` to define the 5 sources
- `npm run import:scrape:sources` to run them in sequence

This runner calls `npm run import:scrape` per source with the configured limits and continues past individual source failures so you get a full batch report.

## Recommended First Pass

1. For each source, do a `--dry-run` of 25 URLs and validate:
   - hosted snapshot exists
   - ingredient count looks real
   - instructions are present and not truncated
   - tags look usable after `recipe-source-normalize`

2. Then scale to 200-300 URLs per source until you reach ~1000 high quality recipes.
