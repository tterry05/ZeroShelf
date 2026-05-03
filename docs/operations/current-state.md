# ZeroShelf Current State

## What ZeroShelf Is Right Now

ZeroShelf is now a real Expo app scaffold backed by Supabase, pgvector, and Gemini-powered Edge Functions.

The current product loop is:

1. User signs in with email/password or continues as a guest.
2. New users finish onboarding as a guest first.
3. User creates a reusable planning preset.
4. User selects recipes they actually want.
5. ZeroShelf recommends compatible additions.
6. User taps `Finish My Plan`.
7. The backend completes the recipe set, builds a grocery list, and saves an active plan.
8. User can start the plan, track tasks, and archive it when done.

This is no longer set up around a Python planner service. The current architecture is Supabase-only on the backend.

## What The App Looks Like

The UI is a warm, structured grocery-planning interface.

Visual direction:

- warm neutral background
- off-white cards
- green primary actions
- amber warning / leftover states
- large editorial headings
- clean metric strips
- grocery-first, system-oriented layouts

Main user-facing screens currently implemented:

- welcome / auth
- onboarding: preferences
- onboarding: household size and target recipe count
- onboarding: pantry baseline
- onboarding: premium pantry input
- onboarding: preset finalization
- planner
- recipe detail
- finalized plan view
- grocery manifest
- active plan tracker
- swap / repair view
- paywall
- account

## What Is Implemented Right Now

### 1. Auth

Implemented:

- email/password flow with magic-link verification on signup
- guest / anonymous sign-in flow
- persisted Supabase auth session in Expo

What this means:

- users can enter the app without creating a traditional account wall
- the app can still attach presets, drafts, plans, and entitlements to a real user id

### 2. Preset Onboarding

Implemented:

- cuisine filters
- dietary filters
- eater count
- target recipe count
- kitchen baseline items
- equipment list
- optional pantry text input for premium users

Important product behavior:

- recipe count is the main planning control
- users are not explicitly setting lunch and dinner coverage in the app
- the product assumes a recipe may cover multiple meals

### 3. Draft-Based Planning

Implemented:

- app creates or reuses an active draft for the user
- selected recipes are stored in the draft
- recommendations update around those selections
- user can add and remove recipes from the draft

Important product behavior:

- the app is built around `keep the recipes you like`
- the user is not forced to restart just because one generated set is bad

### 4. Semantic Recommendations

Implemented:

- dual Gemini embeddings per recipe:
  - `embedding` for overall recipe style / browse intent
  - `ingredient_embedding` for ingredient-base similarity
- vectors stored in Postgres with pgvector
- `rank_recipe_candidates` RPC for canonical candidate ranking
- deterministic ranking in Postgres for:
  - ingredient overlap
  - pantry overlap
  - complementary dish variety
  - package fit
  - cuisine fit
  - goal-tag fit
  - new-item count
  - meal-prep value
  - duplicate-meal penalty

Important product behavior:

- ZeroShelf is not just showing generic “similar” recipes
- it is trying to surface recipes that use the same grocery base while still feeling like different meals

### 5. Recipe Detail

Implemented:

- recipe title, image, publisher, time, servings
- recipe quality strip
- hosted snapshot status
- ingredient list
- hosted cooking steps when imported content exists
- compatibility reasons
- add-to-plan action
- external source fallback
- broken-source reporting

Important product behavior:

- ZeroShelf can now host a recipe snapshot when the import pipeline successfully extracts structured recipe markup
- the original publisher link still stays visible as the canonical backup path
- recipe quality is now part of the product, not just a back-office import concern

### 6. Plan Completion

Implemented:

- app sends `draftId` to the `request-plan-completion` Edge Function
- backend verifies entitlement
- backend loads draft, preset, candidate recipes, and optional pantry snapshot
- backend calls Gemini with structured output
- backend clamps output to valid recipe ids and valid slot count
- backend persists the finished plan

Important product behavior:

- selected recipes stay locked
- Gemini can only choose from allowed candidate recipes
- Gemini does not directly write arbitrary data into the database

### 7. Grocery Manifest

Implemented:

- grocery list grouped from finalized recipe ingredients
- baseline pantry items treated as already owned
- premium pantry snapshot can reduce purchase requirements
- package counts estimated from SKU package sizes
- estimated total cost
- aisle label and temperature zone fields

Important product behavior:

- grocery output is built from catalog + normalized ingredients + SKU data
- it is not generated as a vague AI shopping paragraph

### 8. Active Plan Tracking

Implemented:

- start plan
- relative progress tracking
- task checklist
- next meal block display
- finish plan early
- archived plans list

Important product behavior:

- active plans are not calendar-based
- users are tracking sequence and progress, not obeying fixed dates

### 9. Premium Gating

Implemented:

- free users get one completed plan
- premium unlocks pantry-aware completions
- paywall screen explains the upgrade

Current premium model in code:

- no full billing provider integration yet
- the app now assumes RevenueCat is the eventual billing path
- the native RevenueCat purchase flow still needs SDK wiring

## Backend Architecture Right Now

### Stack

- Expo Router app
- Supabase Postgres
- pgvector
- Supabase Edge Functions
- Gemini API

### Database Schemas

Implemented schemas:

- `catalog`
- `planner`
- `billing`
- `ops`

Core table groups already defined:

- recipe sources
- normalized ingredients
- retail SKUs
- recipes
- recipe ingredients
- presets
- inventory snapshots and inventory items
- plan drafts and draft recipes
- draft recommendations
- completion requests
- finished plans
- plan recipes
- plan blocks
- plan tasks
- grocery lists
- grocery list items
- user entitlements
- recipe embedding jobs
- source reports
- source checks

### Edge Functions

Implemented functions:

- `recipe-embedding`
- `query-embedding`
- `recipe-explanation`
- `recipe-source-normalize`
- `report-recipe-source`
- `parse-inventory`
- `request-plan-completion`

### Gemini Usage

Current Gemini roles:

- generate embeddings
- parse pantry text
- generate recipe-fit explanations
- normalize source recipe content
- complete recipe plans using structured output

Current Gemini boundaries:

- Gemini does not own auth
- Gemini does not own final database writes
- Gemini does not invent arbitrary recipe ids
- Gemini does not directly calculate final grocery rows from scratch

## What The "Magic" Actually Is

The app’s core logic comes from combining three things:

### 1. Vector Similarity

Recipes are embedded and stored in Postgres in two spaces:

- a style embedding for overall vibe, meal role, dish type, and browse intent
- an ingredient embedding for the actual grocery base

When the user has a draft, ZeroShelf generates both a style query and an ingredient query. Postgres then ranks candidates using both distances together instead of relying on one blended vector.

This is how ZeroShelf stays close to the user’s taste and ingredient pattern without collapsing into near-duplicate meal picks.

### 2. Canonical Compatibility Ranking

The key ranking logic now lives in `rank_recipe_candidates`, not in the mobile app.

That function explicitly rewards:

- same core ingredients
- different enough dish shape to keep the plan interesting
- better retail package utilization
- pantry overlap
- meal-prep usefulness

It also explicitly penalizes:

- too many brand-new ingredients
- recipes that are too close to what the user already picked

This is the main product magic now:

`same groceries, different meals, fewer stranded packages`

### 3. Structured Completion

The completion function sends Gemini a constrained JSON payload containing:

- the preset
- the selected recipes
- the candidate recipes already ranked by the compatibility engine
- pantry context
- overlap signals
- complementary-variety signals
- package-fit signals
- new-item signals

Gemini returns:

- added recipe ids
- summaries
- blocks
- tasks
- leftovers
- swap suggestions

Then the backend validates and trims that output before saving it.

### 4. Package-Aware Grocery Construction

After the final recipe set is known, the backend:

- sums normalized ingredient demand
- subtracts pantry quantities
- subtracts baseline items
- maps ingredients to SKUs
- estimates package counts
- estimates total cost

That is how the app gets closer to the `no stranded ingredients` promise without needing a separate planner service.

## Current Production Readiness

## What Is Real

These pieces are real code now:

- app routes
- app state management
- Supabase integration
- database schema
- Edge Function scaffolding
- plan completion path
- premium gating logic
- source reporting logic
- vector search path

## What Has Been Validated

Validated locally:

- Expo mobile TypeScript typecheck
- Expo doctor
- Supabase Edge Function TypeScript syntax check

Validated against the linked Supabase project:

- live database migration run
- live Edge Function deployment

## What Has Not Been Fully Proven Live Yet

Not fully proven end-to-end yet:

- live OAuth redirect configuration
- live pantry parsing against production Gemini credentials
- live plan completion against a populated production recipe catalog
- live RevenueCat purchase flow

So the code path is real, but full production verification still depends on wiring it to a real Supabase project and real environment variables.

## What Still Needs To Be Done

### 1. Connect To A Real Supabase Project

Still needed:

- real `.env` values
- `supabase login`
- `supabase link --project-ref ...`
- `supabase db push`
- `supabase functions deploy ...`

Until that happens, the app is implemented but not truly live.

### 2. Populate The Recipe Catalog

Still needed:

- real recipes in `catalog.recipes`
- normalized ingredients for those recipes
- retail SKU data for the ingredient set
- recipe embeddings generated for the full catalog

Without a real catalog, the recommendation and completion system has nothing meaningful to work with.

### 3. Build A Real Ingestion Workflow

The normalization pieces exist, but a full ingestion system still needs:

- source page fetch
- source content extraction
- recipe-source normalization pipeline
- ingredient normalization pipeline
- SKU mapping strategy
- review / moderation pass for imported recipes

### 4. Configure Email Auth Properly

Still needed:

- email auth enabled in Supabase
- email confirmation turned on
- end-to-end auth verification on device

### 5. Connect Premium To Real Billing

The paywall screen exists, but a full billing flow still needs:

- RevenueCat SDK integration in the Expo app
- success / cancel flow
- webhook or secure backend entitlement update
- reliable premium state sync back into `billing.user_entitlements`

Right now, the UI reflects RevenueCat configuration state, but premium activation is not yet a full production billing system.

### 6. Add Real Source Health Processing

Reporting broken sources is implemented, but there is not yet a full automated remediation loop for:

- rechecking the source
- confirming it is actually broken
- disabling affected recipes
- replacing broken catalog entries

The report records exist. The admin / remediation loop still needs to be built.

### 7. Recipe Embedding Queue Is Now Real, But It Still Needs Live Operations Setup

The embedding path is now queue-based instead of trigger-to-Gemini direct:

- recipe writes enqueue rows into `ops.recipe_embedding_jobs`
- `process-embedding-queue` drains the queue
- quota windows in Postgres enforce:
  - `1000` requests per day
  - `100` requests per minute
  - `30000` tokens per minute
- each recipe uses `1` Gemini embedding request because the recipe vector and ingredient vector are emitted from one batch embedding call
- imports can optionally drain the queue immediately, but they stop cleanly when the quota is full

What still needs to happen per environment:

- deploy the `process-embedding-queue` function
- set the queue worker URL and service token
- schedule `ops.schedule_recipe_embedding_queue_worker('* * * * *')`
- monitor queue depth during larger catalog imports

### 8. Improve Test Coverage

Still needed:

- end-to-end app tests
- function-level integration tests
- live Supabase auth and RLS verification
- real completion-path fixtures
- regression coverage for grocery generation and leftovers

### 9. Decide How Far To Push Determinism

Current completion is Gemini-assisted with hard output constraints.

That is much simpler than the old Python-worker idea, but it is still a design choice.

Still to decide over time:

- whether this is good enough for the product
- whether some tighter deterministic scoring should move into Postgres or TypeScript
- whether grocery / leftover logic needs more exactness later

## What Is Explicitly Not Built Yet

Not built yet:

- push-to-cart retailer integrations
- full payments integration
- admin ingestion UI
- automated source recrawl system
- deep analytics
- barcode scanning
- predictive expiry system
- household sync
- advanced grocery pricing integrations

These are not missing by accident. They are outside the current app slice.

## Current Bottom Line

ZeroShelf is now a real app architecture centered on:

- user-selected recipes
- semantic compatibility discovery
- Gemini-assisted plan completion
- package-aware grocery generation
- simple active-plan tracking
- one free completed plan, then premium

The main thing left is not another architecture rewrite.

The main thing left is turning the current code into a live deployed system with:

- a real Supabase project
- a real recipe catalog
- real Gemini credentials
- real auth
- real premium plumbing

Once that is done, the app can be tested as an actual product instead of just as a codebase.
