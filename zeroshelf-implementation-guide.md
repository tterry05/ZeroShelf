# ZeroShelf Implementation Guide

Built from the saved transcript in `chat.md` on April 26, 2026.

This document does two things the earlier generated spec did not do well:

1. It translates the brainstorm into a buildable product and engineering plan.
2. It fixes the weak assumptions in the prior spec before they become expensive implementation mistakes.

The transcript asked for discovery first, then a final spec. The previous model mostly skipped discovery and jumped straight to architecture. This guide restores that missing step and turns the idea into an implementation document a coding agent can execute.

## 1. What You Were Actually Asking For

The real ask in the transcript was not just "build a meal planning app."

It was:

- validate whether this niche has room
- identify what existing apps already do
- figure out whether users would pay
- define a premium line that feels fair but compelling
- design a deterministic system that uses AI without trusting AI for math
- make the app mobile-first, Android-first, and cross-platform
- use Supabase heavily for data logic and state
- make the product about grocery optimization, not recipe hosting

That means the core product is not "recipes from ingredients."

The core product is:

`package-balanced meal planning`

The app should generate a sequence of meals whose combined shopping list is designed to fully consume what the user buys by the time the set is finished.

That is a sharper product than most competitors.

## 2. Market Read

As of April 26, 2026, the current market is real but still fragmented.

### What existing products already prove

- `Mealime` proves people pay for meal planning, recipe libraries, nutrition filters, and grocery list convenience.
- `eMeals` proves users will subscribe for recurring meal planning tied to grocery shopping and pickup.
- `Cooklist` proves pantry tracking, retailer matching, and pricing visibility are valuable.
- `SideChef` proves users will pay for premium recipes inside a personalized plan.
- `Intent` proves there is demand for autopilot meal planning around goals and preferences.

### What they do not appear to own

They do not clearly own the exact promise you care about:

- a multi-meal plan designed around package exhaustion
- ingredient reuse planned across the full set
- grocery planning as the primary product, not just recipe discovery

That is your opening.

### Competitive takeaway

ZeroShelf should not position itself as:

- another recipe manager
- another pantry scanner
- another macro planner

It should position as:

- the app that plans meals around what you should buy, not just what you can cook
- the app that reduces grocery waste through package-aware planning
- the app that turns "leftover ingredients" from a nuisance into a solved problem

## 3. Would People Pay?

Yes, but only if the app earns trust fast.

Users will not pay for "AI meal planning" by itself. That category is crowded and vague.

They may pay for:

- saving money on wasted groceries
- reducing weekly planning effort
- getting family-sized plans that feel deliberate instead of random
- having pantry-first planning once they trust the core engine
- cost-aware grocery planning that feels tailored to a real store

### What has to be true for paid conversion

The first generated set must feel materially better than what users can do in a notes app or with Mealime.

That means the first experience must show:

- clear plan title
- distinct meals, not repeated variations
- believable grocery total
- an explanation of reuse across meals
- an obvious reduction in waste

If the user cannot immediately see why the set is smarter than a normal meal plan, paywall conversion will be weak.

## 4. The Biggest Corrections To The Earlier Spec

Some parts of the prior spec were directionally good. Some were risky.

### Correction 1: "Zero Waste Guaranteed" is too strong

Do not legally or operationally promise absolute zero waste.

Why:

- produce sizes vary by store
- users substitute ingredients
- users skip meals or eat out
- recipes may not be followed in order
- package sizes are not perfectly standardized

Better product language:

- `Designed to use what you buy across the full set`
- `Package-balanced meal planning`
- `Built to minimize grocery waste`

You can still use "ZeroShelf" as the brand promise, but the app logic and copy should avoid an absolute legal guarantee.

### Correction 2: AI should not generate the set itself

The transcript already hinted at this, and it is correct.

The set must be produced by deterministic logic. AI should only do:

- set title
- short summary
- optional explanation copy
- optional recipe import parsing after strong validation

If the AI chooses the meal combination directly, you lose trust and reproducibility.

### Correction 3: retailer-specific pricing is not a good MVP dependency

The transcript asks for "things they can get at a local Walmart" and local pricing.

That is useful, but it is not the right v1 dependency.

The public Walmart developer docs I found are focused on Marketplace seller APIs, not a clean consumer grocery basket API. That makes live local pricing and package availability a risky foundation for launch.

Recommended path:

- v1: estimated national package costs
- v1.1: regional price multipliers
- v2: store-aware pricing if a reliable compliant data source exists

### Correction 4: 1,000 recipes is not the right starting target

For this product, normalized ingredient quality matters more than catalog size.

A dirty set of 1,000 recipes is worse than a clean set of 250 to 400.

Start with:

- 250 to 400 highly normalized recipes
- strong ingredient ontology
- strong package catalog
- well-tested solver behavior

Then scale the recipe corpus.

### Correction 5: the earlier household multiplier model is too crude

The prior spec used:

- adult male
- adult female
- child bands

That is too coarse and not inclusive enough.

Use serving units instead:

- child small = `0.5`
- child standard = `0.7`
- teen light = `0.9`
- adult light = `0.9`
- adult standard = `1.0`
- adult hearty = `1.25`

This is better product design and better math.

## 5. Product Strategy

ZeroShelf should be built around five principles.

### 5.1 Deterministic first

Package matching, ingredient aggregation, pricing, and plan validation must be deterministic.

### 5.2 Grocery-first, recipe-second

The app exists to answer:

`What should I buy so that I can cook a full set of meals without awkward leftovers?`

The recipes are the means, not the destination.

### 5.3 Link out for instructions

This matches your transcript and is the correct scope.

ZeroShelf should store:

- canonical recipe metadata
- normalized ingredient graph
- prep time
- tags
- short description
- source URL

It should not try to become a full step-by-step cooking media platform in v1.

### 5.4 Trust over novelty

The output must feel explainable. Every set should tell the user:

- why these meals were grouped
- which ingredients are reused
- what gets used early because it is perishable
- what the estimated cost is

### 5.5 Reuse and caching

If two users ask for functionally equivalent plans, the system should reuse a cached template instead of rerunning the whole pipeline.

## 6. The Product Definition

### Core object: a Recipe Set

A recipe set is a generated meal plan with:

- a fixed meal count
- a fixed household serving profile
- a filtered recipe pool
- a recommended order
- a shopping list computed at package level
- an estimated total cost
- a waste score

### Recommended MVP promise

`Generate a family meal set whose groceries are planned to be fully used by the end of the set.`

### Non-goals for MVP

- snacks
- social sharing
- in-app cooking video hosting
- live multi-store checkout
- nutrition coaching
- full pantry computer vision

## 7. Questions The Previous Model Should Have Asked

These are the product decisions the transcript implies but the earlier spec did not properly resolve.

### 7.1 What counts as "used up"?

Recommended answer:

- all planned grocery items should be allocated across the set
- pantry staples can be optionally excluded from strict exhaustiveness
- non-perishable remainders can be tolerated only if they are marked pantry-safe

### 7.2 Which ingredients are pantry staples?

Define a configurable staple class:

- oil
- salt
- pepper
- common dry spices
- flour
- sugar

These should be toggled in onboarding:

- `I already keep common pantry staples`
- `Plan every ingredient explicitly`

### 7.3 Is the app US-only at launch?

Recommended answer:

- yes, US-only for MVP
- English-only
- one default retail environment

### 7.4 Do all meals need to come from your catalog?

Recommended answer:

- yes for first generation quality
- premium users can later import their own recipes into the candidate pool

### 7.5 How strict should the solver be?

Recommended answer:

- first try exact package-balanced plans
- if none exist, fall back to pantry-safe remainder plans
- explain the fallback clearly

### 7.6 Are users optimizing for money, time, or taste?

You need all three, but not equally.

Recommended default ranking:

1. waste minimization
2. plan coherence
3. cost
4. prep time
5. novelty

Users can later tune this.

## 8. Recommended MVP Scope

### Must-have

- email + Google sign-in
- onboarding with household and diet preferences
- saved household presets
- generate a recipe set
- set detail view
- grocery list with package quantities
- per-meal ordering
- estimated cost
- free vs premium gating
- one premium feature strong enough to convert

### Nice-to-have for first paid tier

- pantry priority
- custom recipe URL import
- alternate set regeneration
- budget slider
- prep-time slider

### Push to v1.1 or later

- live store-specific pricing
- barcode pantry management
- OCR pantry intake
- collaborative family planning
- advanced nutrition targets

## 9. Recommended Premium Strategy

The transcript's proposed price points are workable:

- `$6/month`
- `$15/3 months`
- `$45/year`

That pricing sits in a believable consumer productivity range.

### Free tier recommendation

Free should be enough to prove the concept, but not enough to replace premium.

Recommended free tier:

- complete onboarding
- save 1 preset
- preview generated sets
- activate 1 plan at a time
- 2 full generations per month
- no pantry priority
- no custom recipe import
- no alternate set re-roll

This is better than "only one grocery list ever" because users need enough use to trust the product.

### Premium tier recommendation

Premium unlocks:

- unlimited generations
- unlimited saved presets
- pantry priority
- custom recipe import
- alternate set regeneration
- budget optimization
- expanded dietary controls
- priority support
- early access to store-aware pricing when available

### Why pantry priority is a good premium feature

It is valuable, complex, and clearly feels "smarter" than the free tier.

It also increases solver complexity enough that charging for it is rational.

## 10. The Core Experience

### 10.1 Onboarding

You were correct that onboarding needs to ask a lot, and that users should be able to save presets.

Recommended onboarding steps:

1. Household
2. Meal horizon
3. Meal types
4. Dietary exclusions
5. Cuisine preferences
6. Budget preference
7. Pantry staples toggle
8. Save preset

### 10.2 Home feed

The transcript suggests a carousel of set cards. That is viable, but it should not be random.

The home feed should show:

- best fit set
- lower-cost alternative
- quicker-prep alternative
- more adventurous alternative

This makes the options feel intentionally distinct.

Each card should show:

- set title
- meal count
- household size summary
- total cost
- cost per serving
- waste score
- tags like `Quick`, `Budget`, `Kid-Friendly`, `Vegetarian`

### 10.3 Set detail

This screen is where trust is won.

It should include:

- set summary
- why it was chosen
- ordered meals
- ingredient reuse explanation
- grocery list grouped by aisle
- package quantities
- pantry-safe items clearly labeled
- expected cost per meal

### 10.4 Grocery list

This is the real product, not a side effect.

The list should show:

- package item
- quantity to buy
- which meals use it
- whether it is perishable
- when it gets used first

### 10.5 Plan completion

When a user finishes the set:

- mark plan completed
- ask if anything was left over
- capture which items remained
- use this as feedback for the solver

This loop is critical. It gives you real quality data.

## 11. The Solver: The Real Product Engine

This is the heart of ZeroShelf.

### 11.1 Inputs

The deterministic engine takes:

- household serving units
- meal count
- duration
- meal types
- dietary filters
- cuisine preferences
- budget preference
- pantry staples mode
- pantry priority items if premium
- recipe include/exclude history
- optional store or pricing market

### 11.2 Canonical request signature

Before generation, build a normalized request hash:

- sorted dietary tags
- normalized serving unit total
- meal count
- cuisine preferences
- pantry mode
- budget band
- pricing market

This hash is used for:

- cache lookup
- analytics
- template reuse

### 11.3 Candidate retrieval

Pull a candidate pool from curated recipes using:

- diet filters
- prep time bands
- meal type tags
- cuisine tags
- recent-history exclusion

Do not start with a random pool of 50. That is too naive.

Use a staged retrieval strategy:

1. strict filter match
2. diversity balancing
3. candidate scoring
4. shortlist into solver

### 11.4 Ingredient normalization

Every recipe ingredient must map to:

- a canonical ingredient
- a normalized unit
- an edible quantity
- an optional package family

Example:

- `1 bunch cilantro`
- `0.5 bunch cilantro`
- `30g cilantro`

all need to map into a canonical model.

Without this layer, "zero waste" is fake.

### 11.5 Package catalog

The engine cannot reason only in recipe quantities. It must reason in buyable packages.

Each buyable item should have:

- canonical ingredient id
- package size
- unit
- retailer market or default market
- estimated price
- perishability class
- pantry-safe flag

Example:

- black beans, 15 oz can
- pasta, 16 oz box
- baby spinach, 5 oz clamshell

### 11.6 Plan scoring

For each candidate combination, compute:

- package residue score
- perishability risk score
- budget score
- prep time score
- repetition penalty
- cuisine diversity score

Recommended weighted objective:

```text
final_score =
  waste_score * 0.45 +
  perishability_score * 0.20 +
  cost_score * 0.15 +
  diversity_score * 0.10 +
  prep_time_score * 0.10
```

### 11.7 Scheduling

The set is not done when recipes are selected.

It must then be ordered.

Scheduling rules:

- shortest shelf life ingredients get used earlier
- uncooked proteins earlier than pantry meals
- fresh herbs and greens near the front
- frozen and canned meals can move later
- repeated ingredients should be clustered early enough to avoid spoilage but not feel repetitive

### 11.8 Solver fallback levels

Use explicit generation tiers:

#### Tier A

Exact package-balanced plan.

#### Tier B

Plan with only pantry-safe non-perishable remainder.

#### Tier C

Plan with tiny remainder under a strict threshold and explicit user disclosure.

If no set passes Tier C, do not fake it. Return:

- no valid plan
- nearest alternatives
- what constraint caused failure

### 11.9 AI usage

After the deterministic engine locks a set, AI can generate:

- title
- summary
- "why this works" explanation

Use structured JSON output only.

Do not let AI return ingredient math or list quantities.

## 12. How To Make Sets Feel Distinct

You explicitly cared about uniqueness and distinctness. That is correct.

Add hard diversity rules:

- no more than 2 meals with the same primary protein
- no more than 2 meals from the same cuisine cluster
- no duplicate starch base in consecutive meals
- at least one novelty dimension per alternative set

Alternative set types:

- cheapest
- fastest
- most family-friendly
- more adventurous

This makes the carousel feel useful rather than repetitive.

## 13. Data Architecture

The earlier SQL sketch was too small for the real problem.

Use a more deliberate schema.

## 13.1 Schema domains

Separate your database into logical areas:

- `public` for user-owned app data exposed through Supabase APIs
- `catalog` for curated recipe and ingredient data
- `billing` for subscription state and webhook events
- `ops` for generation jobs, logs, and audits

This is cleaner than throwing everything into `public`.

## 13.2 Core tables

### User and preferences

- `public.profiles`
- `public.household_presets`
- `public.user_dietary_preferences`
- `public.user_recipe_exclusions`
- `public.user_pantry_items`
- `public.user_saved_sets`

### Catalog

- `catalog.ingredients`
- `catalog.ingredient_aliases`
- `catalog.ingredient_units`
- `catalog.package_catalog`
- `catalog.recipes`
- `catalog.recipe_sources`
- `catalog.recipe_ingredients`
- `catalog.recipe_tags`
- `catalog.recipe_media`

### Generated planning

- `ops.generation_requests`
- `ops.set_templates`
- `ops.set_template_recipes`
- `ops.set_template_grocery_items`
- `public.user_set_instances`
- `public.user_set_meals`
- `public.user_set_checkoffs`

### Billing

- `billing.customer_entitlements`
- `billing.revenuecat_events`
- `billing.paywall_impressions`

### Import pipeline

- `ops.recipe_import_jobs`
- `ops.recipe_import_results`

## 13.3 Important schema concept: templates vs user instances

This is the key caching design.

### Set templates

Global reusable generated outputs keyed by normalized request signature.

Contain:

- chosen recipe ids
- grocery math
- cost snapshot
- waste score
- generated copy

### User set instances

User-specific saved plan records.

Contain:

- template id
- user id
- preset used
- pantry overrides
- created at
- completion state

This avoids recomputing the same plan for every user.

## 13.4 RLS model

RLS should be simple for user data and strict for internal data.

### Exposed user-owned tables

Enable RLS on:

- profiles
- presets
- pantry items
- saved sets
- checkoffs

Rule:

- users read and write only their own rows

### Internal system tables

Do not expose catalog write access or billing internals directly to clients.

Use:

- private schemas
- service-role access
- security-invoker views or RPCs when needed

## 14. Supabase Responsibilities

You wanted to "fully utilize everything Supabase provides." That is good, but it needs discipline.

### Use Postgres for invariants

Good DB responsibilities:

- profile bootstrap on auth user creation
- updated_at timestamps
- entitlement snapshot updates
- free-tier limits
- normalized status transitions

### Use Edge Functions for orchestration

Good Edge Function responsibilities:

- generate set
- import recipe
- sync subscription state
- send transactional emails
- call Gemini

### Do not bury product logic in triggers

The solver, recipe parsing pipeline, and pricing orchestration should not live in opaque trigger chains.

They belong in tested TypeScript.

## 15. Required Edge Functions

### `generate-set`

Authenticated function that:

- validates entitlement
- normalizes request
- checks cache
- runs solver if needed
- stores template and user instance
- returns set detail

### `regenerate-set-variant`

Creates meaningful alternates:

- cheaper
- faster
- lower waste
- different cuisine mix

### `import-recipe-url`

Premium only.

Flow:

- fetch URL
- extract page content
- parse structured recipe fields
- normalize ingredients
- validate source
- store as user-private recipe or candidate

### `revenuecat-webhook`

Do not put subscription truth behind the website if you can avoid it.

Better design:

- RevenueCat webhook hits a backend endpoint close to your source of truth
- update `billing.customer_entitlements`
- mirror `is_premium` or active entitlement state into app-visible tables

This can be a Supabase Edge Function or another dedicated backend endpoint, but it should not depend on the marketing site being healthy.

### `welcome-email`

Optional, but if used:

- trigger on signup or first premium conversion
- send via Resend

## 16. AI Design

### 16.1 Gemini role

Use Gemini only for:

- structured recipe parsing during imports
- structured set packaging copy
- maybe semantic clustering or fallback search

### 16.2 Model choice

As of April 26, 2026, Google's structured output docs show support for:

- `Gemini 3.1 Pro Preview`
- `Gemini 3 Flash Preview`
- `Gemini 2.5 Pro`
- `Gemini 2.5 Flash`
- `Gemini 2.5 Flash-Lite`

For production metadata generation, prefer a stable model unless you have benchmark evidence that a preview model materially improves output quality for your schema.

### 16.3 Structured output

Always require:

- JSON response MIME type
- explicit schema
- no free-form ingredient math

### 16.4 Cache all AI outputs

Store:

- prompt version
- model id
- request hash
- structured response
- parse validation result

This gives you reproducibility and lets you invalidate older generations later.

## 17. Recipe Ingestion Strategy

This is another area where the previous spec was too casual.

### 17.1 Do not scrape everything just because you can

You need to think about:

- terms of use
- licensing
- whether you are storing full instructions or just structured metadata
- whether you can display images from third-party sites

### 17.2 Safer launch strategy

Use a blended catalog:

- open-license recipes
- manually curated recipes
- user-imported recipes

### 17.3 Why 250 clean recipes beats 1,000 messy ones

The solver needs:

- reliable ingredient normalization
- consistent yields
- coherent meal tags
- reusable ingredient families

Messy recipes destroy the planning engine.

### 17.4 Import pipeline

For every imported recipe:

1. scrape raw content
2. parse title, yield, ingredients, source URL
3. normalize ingredient names
4. convert units
5. assign package families
6. detect missing fields
7. quarantine low-confidence imports

Do not auto-promote bad imports into the main catalog.

## 18. Pricing And Grocery Data

### 18.1 MVP pricing model

Start with package-level estimated costs in the catalog.

Each package entry stores:

- package size
- default cost
- optional region multiplier
- last updated timestamp

### 18.2 Cost outputs

The app should show:

- estimated total basket
- estimated cost per serving
- top expensive items
- cheaper alternate set if available

### 18.3 Retailer-specific roadmap

If you later introduce store-aware pricing, represent price layers separately:

- default catalog price
- market-adjusted price
- retailer-specific price
- date-effective snapshot

This keeps user-visible prices explainable.

## 19. Mobile App Architecture

Use Expo and Expo Router, as requested.

### 19.1 Project stack

Recommended app stack:

- Expo
- Expo Router
- TypeScript
- NativeWind
- TanStack Query
- Zustand for limited client state
- React Hook Form + Zod
- Supabase JS
- RevenueCat
- expo-secure-store
- expo-image
- FlashList
- Sentry

### 19.2 State split

Use Query for:

- server state
- generated sets
- grocery list
- entitlement state
- profile data

Use Zustand only for:

- onboarding wizard local state
- temporary filters
- paywall UI state

Do not store all app data in Zustand.

### 19.3 Suggested route tree

```text
app/
  _layout.tsx
  (auth)/
    sign-in.tsx
    complete-profile.tsx
  (app)/
    home.tsx
    preset/
      new.tsx
      [presetId].tsx
    set/
      [setId].tsx
      [setId]/grocery.tsx
      [setId]/meals.tsx
    pantry/
      index.tsx
    account/
      index.tsx
      billing.tsx
  modal/
    paywall.tsx
    import-recipe.tsx
```

### 19.4 Screen responsibilities

#### `home`

- shows generated set cards
- lets user choose preset
- exposes filters and alternate generation

#### `set detail`

- explains plan logic
- shows meals in order
- provides CTA to activate or save

#### `grocery`

- package-level checklist
- grouped by aisle
- shows meal usage mapping

#### `pantry`

- premium feature
- lets user add pantry items
- marks staples vs perishable inventory

#### `billing`

- surfaces entitlement state
- manages upgrade and restore

## 20. Auth And Subscription Design

### 20.1 Auth

Use:

- email/password or magic link
- Google sign-in

Supabase officially supports Google for web and native applications, including Expo React Native. That aligns with your stack.

### 20.2 Subscription

RevenueCat is the correct choice.

Important implementation note:

- real purchase flows require an Expo development build for testing
- do not expect complete purchase validation in Expo Go

### 20.3 Entitlement source of truth

Store entitlement state in your DB after webhook processing.

The client should not trust only local SDK state for access control.

Use:

- RevenueCat SDK for immediate UX
- backend entitlement table for authoritative checks

## 21. Web Companion Site

The website exists for compliance and funnel support, not as the operational backend for the app.

### Required pages

- landing page
- privacy policy
- terms
- delete account instructions
- contact/support

### Optional pages

- FAQ
- waitlist or launch updates
- feature explainer pages for ads

### Recommended boundary

Keep the site simple:

- Next.js App Router
- static marketing
- support pages
- optional Resend contact capture

Do not put core mobile business logic here unless there is a good operational reason.

## 22. Email Design

Use Resend for:

- welcome email
- premium upgrade confirmation
- support acknowledgements

Good event triggers:

- user signs up
- user converts to premium
- user imports first recipe
- user completes first plan

Keep emails short and product-anchored.

## 23. Analytics

You need analytics from day one or you will not know whether the solver is actually good.

Track:

- onboarding completion rate
- first generation success rate
- time to first saved set
- first grocery view rate
- free to premium conversion
- premium feature usage
- plan completion rate
- reported leftover rate
- manual edit rate after generation

The most important metric is not raw retention. It is:

`percentage of plans completed with low reported leftovers`

That is the product truth signal.

## 24. Testing Strategy

This app will fail if the solver is not tested heavily.

### 24.1 Unit tests

Test:

- serving unit scaling
- ingredient normalization
- package matching
- residue scoring
- perishability scheduling

### 24.2 Golden fixtures

Create fixed fixture households and recipe pools.

Examples:

- family of 4, 10 dinners, no pantry
- couple, 14 lunches, vegetarian
- family, budget-low, kid-friendly
- premium user with pantry eggs, rice, onions, pasta

The same inputs should produce stable valid outputs unless the underlying catalog changes.

### 24.3 Edge function tests

Contract test:

- request validation
- auth
- cache hit behavior
- cache miss behavior
- fallback tiers
- webhook processing

### 24.4 RLS tests

Verify users cannot:

- read other users' pantry items
- access other users' plans
- mutate billing tables

### 24.5 End-to-end mobile tests

Flow coverage:

- sign in
- onboarding
- generate set
- activate plan
- open grocery list
- trigger paywall
- upgrade
- restore purchases

## 25. Recommended Delivery Phases

### Phase 0: discovery lock

Decide and document:

- strictness of waste logic
- staple policy
- free tier rules
- premium line
- launch geography

### Phase 1: data foundation

Build:

- ingredient ontology
- package catalog
- curated recipe schema
- import quarantine pipeline

### Phase 2: solver MVP

Build:

- deterministic planner
- scoring
- fallback tiers
- template caching

No AI title generation yet if it slows delivery.

### Phase 3: mobile MVP

Build:

- auth
- onboarding
- home feed
- set detail
- grocery list

### Phase 4: monetization

Add:

- RevenueCat
- entitlement sync
- premium gating
- paywall

### Phase 5: AI packaging

Add:

- title generation
- summary generation
- import recipe parsing

### Phase 6: website and compliance

Build:

- landing
- privacy
- terms
- delete account
- support

### Phase 7: quality pass

Run:

- solver correctness pass
- pricing sanity pass
- Android QA
- subscription QA
- analytics validation

## 26. What The Coding Agent Should Build First

If implementation starts immediately, this is the correct order:

1. create the ZeroShelf monorepo or app folder structure
2. define the database schemas and migrations
3. define the ingredient ontology and package catalog format
4. implement the deterministic solver in isolation with tests
5. build the `generate-set` edge function
6. build mobile auth and onboarding
7. wire the home feed and set detail to real generated data
8. add grocery list rendering
9. add RevenueCat and free-tier gating
10. add pantry priority
11. add recipe import
12. add website and support pages

That sequence protects the core product. If you build UI first or AI first, you will hide the hardest problem instead of solving it.

## 27. Final Product Recommendation

The idea is viable.

The strongest part is not "AI meal plans." It is the narrower promise:

- meal planning that is package-aware
- grocery planning that reduces leftover waste
- a product that links meal selection to actual purchase exhaustion

That is differentiated enough to build around.

The main risk is not whether the UI can be built. The main risk is whether the data model and solver are precise enough to earn trust.

That is why the implementation should start with:

- normalized ingredient data
- package catalogs
- deterministic scoring
- strong testing

Only after that should the AI polish layer and premium features expand.

## 28. Source Links

Market and competitor references:

- Mealime Pro features: https://support.mealime.com/article/79-mealime-pro
- eMeals pricing: https://support.emeals.com/portal/en/kb/articles/emeals-cost
- Cooklist app overview: https://cooklist.com/cooklist-app
- SideChef Premium pricing and positioning: https://www.sidechef.com/premium/
- Intent positioning: https://www.intentapp.com/

Technical references:

- Supabase Google auth: https://supabase.com/docs/guides/auth/social-login/auth-google
- Supabase Edge Functions: https://supabase.com/docs/guides/functions
- RevenueCat with Expo: https://www.revenuecat.com/docs/getting-started/installation/expo
- Resend with Next.js: https://resend.com/docs/send-with-nextjs
- Gemini structured output docs: https://ai.google.dev/gemini-api/docs/structured-output
- Expo Router intro: https://docs.expo.dev/router/introduction/
- create-expo-app docs: https://docs.expo.dev/more/create-expo/

