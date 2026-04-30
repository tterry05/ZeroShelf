# Rated Hosted Recipe System

Superseded note: Punchfork is no longer the active import source because it is too expensive for this phase. Use [operations/recipe-import-runbook.md](</C:/Users/tommy/OneDrive/Desktop/LakefrontStudios/ZeroShelf/docs/operations/recipe-import-runbook.md>) for the current TheMealDB import path.

This is the current design for the recipe quality and hosting layer in ZeroShelf.

## The product goal

The recipe system should do three things at the same time:

1. only surface recipes people are actually likely to want
2. keep the ZeroShelf recipe page useful without forcing an immediate link-out
3. preserve the original publisher URL as the canonical fallback

## Current source strategy

### Discovery and quality signal

Use **Punchfork** as the import feed because it gives us:

- a `rating` field on a `1-100` scale
- `top` and `trending` search modes
- trusted publisher attribution
- canonical publisher URLs

### Hosted recipe content

After pulling a Punchfork result, fetch the linked publisher page and extract `schema.org/Recipe` JSON-LD when it exists.

That scrape layer is what powers the ZeroShelf-hosted recipe page:

- ingredient list
- instructions
- yield
- time
- author
- source-page aggregate rating and review count when available

### Fallback behavior

If the publisher page does not expose enough structured recipe data:

- keep the recipe selectable if the rest of the metadata is still usable
- mark the recipe as `external_only` or `needs_review`
- show the source fallback clearly in the UI

## Current database shape

### On `catalog.recipes`

These fields now carry recipe quality and hosting state:

- `publisher_name`
- `publisher_url`
- `quality_score`
- `quality_score_source`
- `source_rating_value`
- `source_rating_count`
- `source_rating_scale`
- `hosted_content_status`

### On `catalog.recipe_contents`

This table now carries the hosted snapshot:

- `content_status`
- `content_source`
- `author_name`
- `attribution_text`
- `yield_text`
- `time_text`
- `hero_description`
- `ingredient_groups`
- `instruction_steps`
- `equipment_items`
- `storage_notes`
- `raw_schema`

## Current UI behavior

Recipe cards now show:

- quality signal
- hosted-vs-source state
- publisher attribution

Recipe detail pages now support:

- `Recipe Quality` strip
- hosted snapshot state copy
- hosted instruction steps when available
- publisher attribution
- original-source backup link

## Current ranking behavior

`public.rank_recipe_candidates(...)` now uses quality and hosting state, not just compatibility.

The ranking still prioritizes:

- ingredient reuse
- pantry overlap
- complementary variety
- package fit
- meal-prep value

It now also adds:

- a bonus for stronger `quality_score`
- a bonus for `hosted_snapshot`
- a penalty for `needs_review`

That means the engine is less likely to recommend a technically compatible but weak recipe.

## Where Gemini is used

Gemini is still important, but it stays inside narrow roles:

- normalize scraped recipe content into browse tags and structured catalog metadata
- generate embeddings for recipe style and ingredient similarity
- help complete a user’s plan from bounded candidate sets
- write explanation copy and leftover notes from deterministic facts

Gemini is not the source of truth for:

- recipe quality ranking
- hosted content existence
- publisher attribution
- grocery arithmetic

## What still needs to improve

1. Add a publisher allowlist and review policy before very large imports.
2. Add refresh jobs so hosted snapshots can be re-scraped when publisher pages change.
3. Add stronger extraction for:
   - storage notes
   - equipment
   - grouped ingredients
4. Add manual review tools for recipes marked `needs_review`.
5. Decide how aggressive ZeroShelf should be about keeping partially hosted recipes selectable.

## Bottom line

The system is no longer:

- weak-source import first
- instant link-out only

It is now:

- rated discovery first
- hosted snapshot when possible
- source fallback always preserved
