# ZeroShelf Implementation Guide

Revised on April 26, 2026.

This version is rebuilt from the stitched UX export and the latest product clarifications:

- ZeroShelf is the only user-facing brand. Remove `Kitchen Logistics` from the product language.
- Users pick recipes they actually want first.
- The system only surfaces recipes that fit the current draft.
- The user does not set explicit lunch or dinner coverage targets in the app.
- Recipe count matters because one recipe can intentionally be eaten multiple times.
- One completed plan and grocery list is free. Additional plan completions require premium.
- `Current Ingredients` is a premium-only onboarding step used to entice upgrades, not a core free-tier dependency.
- Full recipe instructions remain on external recipe sites permanently.
- Small leftovers are acceptable if they are disclosed clearly and paired with practical usage guidance.
- Active plans are progress-based, not calendar-date-based.
- Barcode scanning, predictive expiry, multi-location sync, and waste analytics are future concepts and are removed from MVP scope.

This guide replaces the earlier draft that mixed SQL-heavy completion logic, broader pantry-management scope, and recipe-coverage controls that the stitched UX does not actually collect.

## 1. Product Definition

ZeroShelf is not a recipe publisher and not a generic meal planner.

ZeroShelf is a recipe-selection system that:

- lets people choose external recipes they actually want to cook
- uses semantic retrieval plus deterministic ingredient logic to narrow what they should pick next
- completes the rest of the recipe set around those picks
- builds a grocery list that tries to consume what gets purchased across the whole plan
- explains why recommendations, additions, swaps, and leftovers happened
- keeps lightweight progress tracking after the user starts the plan

The core promise is:

`Pick recipes you like. ZeroShelf makes the rest fit together so fewer ingredients get stranded.`

## 2. Product Truth From The Stitched UX

The stitched export defines a very specific product loop:

1. Auth entry with email/password sign in or `Continue as guest`
2. Lightweight onboarding for taste, horizon, household size, kitchen baseline, equipment, and a premium pantry teaser
3. A planner screen centered on compatibility, inventory impact, and `Suggested Additions`
4. Recipe detail screens that explain `Why this fits your plan`
5. A handoff step where the app completes the remaining plan around the user's selected recipes
6. A finished-plan screen that clearly separates:
   - `Selected by You`
   - `Added by ZeroShelf`
7. A grocery manifest
8. An active-plan screen with progress, tasks, and early exit
9. Account and premium upgrade states

The UX also implies these implementation requirements:

- recommendations need explanation objects, not just scores
- external recipe source attribution is mandatory
- the plan model needs relative meal blocks and tasks, not hard calendar scheduling
- the grocery model needs estimated cost, aisle grouping, and verified-owned item states
- the system must support reporting broken recipe sources

## 3. Confirmed MVP Decisions

### 3.1 What the user does and does not configure

The user configures:

- plan horizon, such as 1 week, 2 weeks, or 3 weeks
- target number of distinct recipes they want in the set
- taste, dietary, effort, and equipment preferences
- optional premium current-ingredient input
- which recipes they explicitly want in the plan

The user does not configure:

- explicit lunch coverage counts
- explicit dinner coverage counts
- exact meal-slot-by-slot schedule targets

The app therefore produces:

- a completed recipe set of the requested size
- an estimated meal-coverage summary
- a relative eating sequence with batch-friendly reuse

Coverage in MVP is estimated from recipe yield, eater count, recipe role, and batch fit. It is not a hard target constraint.

### 3.2 Premium model

Premium includes:

- current-ingredient free-text pantry input
- pantry-aware completion and grocery reduction
- more than one completed plan

Free tier includes:

- onboarding
- recipe browsing
- draft building
- one completed plan and grocery manifest

### 3.3 External recipe policy

ZeroShelf does not host full instructions.

Each recipe in the catalog must keep:

- source URL
- source name
- image
- normalized ingredient data
- compact metadata

When the user wants to cook, ZeroShelf links out to the original source. Users must also be able to report that a source page is broken or unavailable.

### 3.4 Leftover policy

Zero leftover is still the optimization goal.

However, small leftovers are allowed if:

- they are quantified
- the user sees them before starting the plan
- the system explains the tradeoff
- the system provides a practical extra-use note when possible

Examples:

- `You will likely have about 15% of the cilantro left. Use extra as garnish on Taco Bowls and Enchiladas if you want to reduce that remainder.`
- `About 0.5 cup of broth may remain after this set. Acceptable remainder because swapping would add 4 new items.`

## 4. MVP Flow

## 4.1 Welcome and identity

The app starts with:

- email sign-in
- guest entry

Guest mode should still create a durable owner identity for drafts and plans. Prefer a device-scoped guest owner id or equivalent anonymous auth pattern so the rest of the system does not need a separate data model.

## 4.2 Onboarding

Onboarding should persist a reusable preset with:

- horizon_days
- target_recipe_count
- eater_count
- appetite_profile
- preferred cuisines
- dietary boundaries
- effort level
- max prep time
- baseline pantry assumptions
- equipment availability

Replace the earlier adults / teens / children calorie model with:

- `eater_count integer`
- `appetite_profile enum(low, normal, high)`

That is easier to explain, easier to store, and still supports meal-yield estimation.

New accounts should only be created after onboarding is complete. Guest mode remains the entry point for first-time users.

## 4.3 Premium pantry teaser

The stitched UX makes `Current Ingredients` a locked premium screen. Keep that behavior.

The free user sees:

- the feature
- what it would do
- that the system can parse loose pantry text into structured inventory
- a skip action

Premium users can attach a pantry snapshot to completion requests. Free users cannot.

## 4.4 Recipe discovery

The planner screen should show:

- current draft efficiency
- suggested additions
- why a suggestion is good
- how many new items it introduces
- a strong completion CTA once the user is close to their target recipe count

Discovery is not a raw infinite feed. It is a compatibility engine around the current draft.

## 4.5 Recipe detail

The recipe detail screen needs to support:

- source image
- prep time
- servings
- ingredient list
- inventory status indicators such as `IN DRAFT` or `REQ`
- fit reasons like grocery reuse or meal-prep fit
- `Add to Plan`
- `View full recipe`

This means the backend needs both:

- normalized ingredient rows for math
- compact UI explanation rows for display

## 4.6 Plan completion

When the user asks ZeroShelf to finish the plan:

- all user-picked recipes become locked
- the system can add recipes until the target recipe count is reached
- the system may propose swaps if the draft is obviously wasteful
- the system may disclose small leftovers if no cleaner solution exists

## 4.7 Finished plan

The finished plan must persist:

- summary metrics such as estimated cost, estimated meals covered, and reuse score
- which recipes were selected by the user
- which recipes were added by ZeroShelf
- explanation notes for system-added recipes
- a relative schedule with repeated-use blocks like `Days 1-3 Lunch`

## 4.8 Grocery manifest

The grocery manifest must persist:

- items to buy
- items considered already owned
- aisle or section grouping when available
- estimated quantity display
- estimated total cost
- price / accuracy confidence

## 4.9 Active plan

Starting a plan should create an `active` state.

The active-plan system needs:

- progress counters
- today's or next meal block
- checklist tasks such as shopping, prep, or cook
- `Finish Plan Early`

It must not require hard dates.

Store relative sequence blocks and task status. The UI can render `Day 1`, `Day 2`, and so on based on plan progression, not calendar dates.

## 5. Non-Negotiable Technical Principles

### 5.1 LLMs do not own grocery math

Gemini may help with:

- recipe-page normalization
- semantic search embeddings
- converting deterministic facts into UI copy
- generating leftover-use suggestions from explicit facts

Gemini may not decide:

- grocery quantities
- package counts
- leftover percentages
- plan feasibility
- final recipe inclusion

Those stay deterministic.

### 5.2 User selections are first-class constraints

If the user chose a recipe, the planner may:

- keep it
- build around it
- propose a swap
- disclose leftovers

The planner may not silently remove it.

### 5.3 Premium pantry input is optional

The system must produce a valid plan without pantry input.

Premium inventory improves the result but must never be required for a basic completion.

### 5.4 Explanations are part of the product

The UX is built around trust.

That means the system must generate structured reasons for:

- recipe compatibility
- system-added recipes
- swap suggestions
- leftover disclosures

### 5.5 External source reliability must be managed

Because ZeroShelf links out permanently, source health is part of the catalog system, not an edge case.

## 6. Recommended Architecture

## 6.1 Stack

- Mobile app: Expo + Expo Router + TypeScript
- Database: Supabase Postgres
- Vector search: pgvector inside Supabase
- Embedding automation: Postgres triggers + `pg_net` + Supabase Edge Functions
- AI inference: Gemini 3 Flash family for structured generation, extraction, and completion
- Completion runtime: Supabase Edge Functions + Postgres RPC + typed TypeScript persistence
- Realtime updates: optional later, not required for MVP completion
- File / raw source storage: Supabase Storage for source snapshots if needed

## 6.2 Why this split is the right complexity

Keep embeddings database-native because:

- recipe rows own their vectors
- insert / update behavior can be automated at the data layer
- search RPCs stay close to the data

Keep final completion inside Supabase because:

- the app only needs one server-side platform to ship and monitor
- plan completion can run as an authenticated Edge Function without another deployment target
- Postgres can stay responsible for canonical data, idempotency, and persistence
- Gemini can handle selection, extraction, and explanation tasks through structured outputs while TypeScript enforces recipe-count, ownership, and storage rules

## 6.3 High-level services

### Mobile app

Responsibilities:

- onboarding
- draft interactions
- recipe browsing and detail views
- invoking search and completion endpoints
- showing completion, grocery, and active-plan states

The mobile app should never:

- generate embeddings
- call Gemini directly
- calculate quantities
- decide which system recipes to add

### Supabase Postgres

Responsibilities:

- catalog persistence
- preset persistence
- draft persistence
- plan persistence
- grocery persistence
- active-plan state
- embedding columns and indexes
- embedding job queue
- source-health tables
- paywall and entitlement state

### Supabase Edge Functions

Responsibilities:

- Gemini API calls
- secure query-embedding generation
- secure explanation generation
- secure recipe-page extraction calls
- synchronous plan completion
- grocery aggregation and leftover disclosure persistence
- handling user-reported broken sources

### Catalog ingestion path

Responsibilities:

- source recipe import
- structured data fetch such as JSON-LD when available
- Gemini-based normalization when source data is incomplete
- ingredient normalization
- URL health checks

## 7. Domain Model

## 7.1 Preset

A preset is the reusable planning profile.

Core fields:

- name
- horizon_days
- target_recipe_count
- eater_count
- appetite_profile
- cuisines
- dietary_tags
- max_prep_minutes
- effort_level
- baseline pantry items
- equipment

## 7.2 Recipe source

A recipe source represents the external URL and its health.

Core fields:

- source_url
- canonical_url
- source_domain
- source_name
- source_status
- last_http_status
- last_checked_at
- broken_report_count
- last_content_hash

## 7.3 Recipe catalog entry

A recipe catalog row represents the normalized summary ZeroShelf uses internally.

Core fields:

- title
- image_url
- source_url
- servings_default
- prep_time_minutes
- meal_role
- meal_prep_score
- lunch_fit_score
- dinner_fit_score
- max_repeat_uses
- cuisine tags
- dietary tags
- equipment tags
- embedding

## 7.4 Draft

A draft is the user's selected recipe set before completion.

Core fields:

- preset_id
- target_recipe_count
- selected_recipe_count
- selected recipes in order
- draft status

## 7.5 Completion request

A completion request freezes the current draft and asks the planner to finish it.

Core fields:

- draft_id
- optional inventory_snapshot_id
- planner_version
- request_hash
- status
- failure_reason

## 7.6 Finished plan

A finished plan is the solved output before the user starts tracking it.

Core fields:

- title
- target_recipe_count
- selected_recipe_count
- added_recipe_count
- estimated_meals_covered
- estimated_total_cost
- reuse_score
- leftover_disclosure
- recipe assignments
- explanation notes
- relative schedule blocks
- grocery manifest

## 7.7 Active plan

An active plan is a started plan with progress.

Core fields:

- plan_id
- state
- current_block_index
- task status
- started_at
- ended_at

No hard calendar dates are required for MVP.

## 7.8 Billing entitlement

Entitlements answer:

- can this owner finish another free plan?
- can this owner attach premium pantry input?
- does this owner have premium access now?

## 8. Search and Compatibility Engine

## 8.1 Search objective

The search system does not try to find recipes that are merely similar.

It tries to find recipes that are:

- semantically adjacent enough to fit the user's taste
- ingredient-compatible with the current draft
- efficient in terms of added items
- plausible for repeated eating
- valid for the preset's equipment and dietary boundaries

## 8.2 Canonical embedding input

Each recipe embedding should be built from stable recipe facts, not visual copy.

Preferred format:

```text
title: Chicken Taco Bowls
meal_role: lunch
cuisines: mexican
ingredients: chicken breast, lime, cilantro, sour cream, taco seasoning, black beans, rice
```

Rules:

- ingredients should be canonical and comma-separated in a stable order
- include title for context
- do not include marketing descriptions
- do not include explanation copy or source-site prose

## 8.3 pgvector setup

Use Supabase Postgres with:

- `vector` extension
- `pg_net` extension
- `vector(768)` columns

Use `gemini-embedding-2` with `outputDimensionality = 768`.

768 dimensions are the practical default here because Google documents 768 as a recommended embedding size and it keeps storage and index costs reasonable while still supporting semantic retrieval.

## 8.4 Search flow

1. Client asks for recommendations for a draft or for similar recipes to a chosen recipe.
2. Edge Function builds a query string from the draft state.
3. Edge Function requests a Gemini query embedding.
4. Edge Function calls a Postgres RPC such as `match_recipes`.
5. SQL returns an oversampled candidate set from the vector index.
6. Deterministic compatibility scoring narrows the final list.
7. Explanation generation turns the deterministic facts into UI copy.

## 8.5 Why oversampling matters

Supabase documents that IVFFlat and HNSW can return fewer filtered rows than requested if you apply restrictive filters after the vector search.

To avoid weak result sets:

- fetch more rows than the UI needs
- then apply ingredient and preset filters
- then rerank

For example, ask the vector layer for 50 rows even if the UI only needs 10.

## 8.6 Deterministic recommendation scoring

Compatibility ranking should combine:

- vector distance
- shared ingredient count
- new ingredient count
- baseline pantry fit
- equipment fit
- dietary fit
- meal-prep fit
- repeated-use potential
- source health

Sample weighted score:

```text
compatibility_score =
  semantic_fit_score * 0.25 +
  shared_ingredient_score * 0.25 +
  low_new_item_score * 0.15 +
  meal_prep_fit_score * 0.15 +
  pantry_fit_score * 0.10 +
  source_health_score * 0.05 +
  diversity_score * 0.05
```

The exact weights should be tuned with fixtures, but the architecture should assume hybrid scoring from day one.

## 9. Gemini-Assisted Completion Engine

## 9.1 Completion goal in MVP

The completion engine does not fill explicit lunch and dinner quotas in MVP.

It does this instead:

- respects the user's locked picks
- reaches the preset's target recipe count
- prefers candidates that reuse draft ingredients, baseline items, and premium pantry items
- estimates repeated meal use from servings and repeat limits
- produces relative plan blocks instead of dated meals
- discloses leftovers honestly instead of promising perfect zero waste

This matches the stitched UX and keeps the system simple enough to ship entirely on Supabase.

## 9.2 Completion architecture

Completion is a single authenticated Edge Function, not a separate worker tier.

The flow is:

1. Load the preset, draft, selected recipes, and optional pantry snapshot from Postgres.
2. Load vector-ranked candidate recipes from Postgres.
3. Build a constrained JSON payload that includes:
   - locked recipes
   - candidate recipes
   - target recipe count
   - ingredient overlap signals
   - pantry hints
   - baseline items
4. Call Gemini structured output to choose added recipes, plan blocks, tasks, leftover disclosures, and optional swap suggestions.
5. Enforce hard rules in TypeScript before persisting:
   - locked recipes must remain
   - added recipes must come from the allowed candidate list
   - added recipes are capped to the remaining recipe slots
6. Build the grocery list from normalized ingredients plus retail SKU metadata.
7. Persist the finished plan, grocery items, blocks, tasks, and swap rows in Postgres.

Gemini is responsible for constrained selection and explanation.

Postgres plus Edge Function code remain responsible for:

- ownership and entitlement checks
- idempotency via `request_hash`
- exact row persistence
- grocery quantity aggregation
- package-count estimation
- price rollups
- plan lifecycle state

## 9.3 Required inputs

- preset
- locked recipes
- target recipe count
- normalized ingredients for selected recipes
- candidate recipes from vector search plus deterministic reranking
- retail SKU metadata for normalized ingredients

Optional premium input:

- current pantry snapshot

## 9.4 Hard rules enforced after Gemini output

- Locked recipes are never removed.
- Added recipes must belong to the candidate set.
- The final plan cannot exceed `target_recipe_count`.
- Broken, removed, or review-required sources are filtered before completion input is built.
- Grocery rows are always rebuilt from catalog ingredients and SKU data, never copied from model text.

## 9.5 Estimated coverage model

Because the user does not input explicit coverage targets, coverage is estimated.

Suggested formula:

```text
estimated_meal_uses =
max(
  1,
  min(
    max_repeat_uses,
    round(servings_default / eater_count)
  )
)
```

This is how the app can truthfully say things like:

- `Good for 3 make-ahead lunches`
- `Likely covers 2 dinners`

without pretending the user configured exact slots in advance.

## 9.6 Grocery and package handling

The MVP completion path does not run full mathematical optimization.

Instead it:

- aggregates normalized ingredient quantities across the finalized recipe set
- subtracts pantry quantities when a premium snapshot exists
- skips baseline items
- selects the cheapest known SKU per normalized ingredient
- estimates package counts by `ceil(remaining_quantity / package_quantity_base)`

This keeps the system operationally simple while still producing package-aware grocery output.

## 9.7 Small-leftover policy

Small leftovers are acceptable when they are cheaper or simpler than forcing a recipe swap.

Classify leftovers into:

- `none`
- `acceptable_small`
- `repair_recommended`

Rules of thumb:

- `acceptable_small` is shown inline on the plan details screen
- `repair_recommended` can surface a swap suggestion or an extra-use note

## 9.8 Swap mode

When the completion output still leaves a visibly bad remainder, the system may propose a repair option:

- identify the ingredient driving the unattractive leftover
- suggest one compatible replacement from the existing candidate pool
- keep the user’s selected recipes locked unless the user explicitly chooses the swap

## 9.9 Leftover-use notes

After deterministic math is complete, the system may ask Gemini to generate a short leftover-use tip from fixed facts.

Gemini may:

- rewrite the fact into useful language
- suggest optional extra use of the ingredient within already selected recipes

Gemini may not:

- alter stored quantities
- rewrite the grocery list
- claim a leftover was eliminated when it was not

## 10. Relative Scheduling And Active Plans

## 10.1 Relative blocks, not dated events

Store plan sequencing as relative blocks:

- `Day 1 Dinner`
- `Days 2-4 Lunch`
- `Prep before first lunch block`

These are labels over ordered blocks, not calendar commitments.

## 10.2 Active-plan transitions

Plan states:

- `ready`
- `active`
- `archived`
- `abandoned`

Starting a plan:

- sets plan state to `active`
- creates task rows
- initializes current block index

Advancing a plan:

- marks tasks done
- moves current block index
- optionally marks recipes as completed

Finishing early:

- archives the plan
- marks remaining tasks as skipped
- preserves progress history

## 10.3 Task generation

Create task rows from the finished plan:

- grocery shopping
- prep tasks
- cook tasks
- optional leftovers reminder

The task system is lightweight by design. It is not a full meal calendar.

## 11. External Recipe Source Handling

## 11.1 Catalog strategy

For MVP, use a curated recipe catalog.

Do not open the platform to arbitrary user-submitted URLs yet.

That keeps:

- source quality higher
- normalization easier
- breakage management tractable

## 11.2 Source import pipeline

For each curated source URL:

1. Fetch page
2. Parse structured data such as JSON-LD if present
3. Fallback to Gemini structured extraction if needed
4. Normalize ingredients
5. Generate embedding through DB automation
6. Mark recipe active

## 11.3 Broken-source reporting

Users need a `Report Recipe Unavailable` action.

When used:

- insert a report row
- increment source report count
- create a recheck job
- if confirmed broken, hide the recipe from future recommendations

## 11.4 Health checks

Run periodic checks against active sources:

- HTTP status
- content hash drift
- canonical URL changes

If a page hard fails or looks materially changed:

- move source to `review_required`
- suppress recommendations until revalidated

## 12. AI Responsibilities And Prompting Strategy

## 12.1 Verified model defaults as of April 26, 2026

Official Google docs currently show:

- general fast inference model: `gemini-3-flash-preview`
- low-cost 3.1-series flash variant: `gemini-3.1-flash-lite-preview`
- stable embedding model: `gemini-embedding-2`

The docs do not currently show a general `gemini-3.1-flash` endpoint code on the public models pages I verified for this rewrite.

Therefore:

- default user-facing inference model: `gemini-3-flash-preview`
- default background low-cost model when acceptable: `gemini-3.1-flash-lite-preview`
- default embedding model: `gemini-embedding-2`

Use runtime configuration, not hardcoded literals scattered across the codebase:

```text
GEMINI_PRIMARY_MODEL=gemini-3-flash-preview
GEMINI_BACKGROUND_MODEL=gemini-3.1-flash-lite-preview
GEMINI_EMBEDDING_MODEL=gemini-embedding-2
GEMINI_EMBEDDING_DIMENSIONS=768
```

If `models.list` later exposes a different stable `3.1` Flash endpoint for the project, switch the environment variable, not the architecture.

## 12.2 What Gemini should handle

Use Gemini for:

- recipe-page normalization from messy source content
- query and recipe embeddings
- compatibility explanation copy
- system-added recipe explanation copy
- swap explanation copy
- leftover-use notes

Do not use Gemini for:

- grocery quantity calculation
- package balancing
- recipe-count completion
- slot allocation
- leftover classification

## 12.3 Prompting rules for Gemini 3 Flash

Based on current Google guidance:

- keep instructions precise and direct
- place critical constraints in the system instruction
- use clear structure such as XML or Markdown sections
- keep long context first, task last
- include few-shot examples for every structured production task
- keep Gemini 3 temperature at the default unless you have benchmark evidence otherwise
- use `thinkingLevel`, not `thinkingBudget`, for Gemini 3 models

For ZeroShelf:

- use `thinkingLevel: "minimal"` for short UI explanation tasks
- use `thinkingLevel: "low"` for recipe extraction and richer normalization tasks
- do not pay for `high` thinking in normal UX flows

## 12.4 Shared system-prompt pattern

Every production prompt should use the same shape:

```text
<role>
You are a ZeroShelf structured-output assistant for [task].
</role>

<boundaries>
- Use only the provided facts.
- Never invent ingredients, quantities, prices, yields, source metadata, or safety claims.
- Never change any number or unit from the input.
- Return valid JSON matching the schema exactly.
- If a field is unknown, use null or the schema's fallback value.
- Never use the words "logistics", "ledger", or "larder".
</boundaries>

<style>
- Consumer-facing
- Calm
- Specific
- No hype
</style>

<task>
[task-specific instructions]
</task>
```

## 12.5 Prompt: recipe-page normalization

Use this for ingestion when source structured data is incomplete.

System prompt:

```text
<role>
You normalize external recipe pages into structured ZeroShelf catalog data.
</role>

<boundaries>
- Use only facts from the provided source page content.
- Prefer explicit source facts over inference.
- Never invent ingredients, timings, servings, or instructions.
- If the source page is missing a field, return null.
- Preserve raw ingredient wording where provided.
- Return JSON only.
</boundaries>

<task>
Extract the recipe title, source metadata, servings, prep and cook times, meal-role hints, equipment hints, and ingredient lines.
</task>
```

Few-shot examples must include:

- a clean JSON-LD page
- a messy page with partial timing and ingredients
- a missing-field page where null handling is demonstrated

## 12.6 Prompt: compatibility explanation

System prompt:

```text
<role>
You turn deterministic ZeroShelf planner facts into concise recipe-fit explanations.
</role>

<boundaries>
- Use only supplied facts.
- Never change numbers, units, ingredient names, recipe names, or money values.
- Do not explain the math.
- Do not add culinary advice unless a dedicated leftover-tip field is requested.
- Return JSON only.
</boundaries>

<task>
Write 1 to 3 short explanation objects for why a recipe fits the current draft.
</task>
```

Expected schema shape:

```json
{
  "type": "object",
  "properties": {
    "reasons": {
      "type": "array",
      "minItems": 1,
      "maxItems": 3,
      "items": {
        "type": "object",
        "properties": {
          "kind": {
            "type": "string",
            "enum": ["grocery_reuse", "meal_prep", "low_new_item_count", "premium_inventory_use"]
          },
          "title": { "type": "string" },
          "body": { "type": "string" }
        },
        "required": ["kind", "title", "body"],
        "additionalProperties": false
      }
    }
  },
  "required": ["reasons"],
  "additionalProperties": false
}
```

## 12.7 Prompt: leftover-use tip

System prompt:

```text
<role>
You write optional leftover-use notes for ZeroShelf.
</role>

<boundaries>
- Use only the provided leftover facts and selected recipes.
- Never claim a leftover is eliminated unless the facts say so.
- Never change the stored remainder amount.
- Keep advice optional and short.
- Do not provide food safety claims or step-by-step cooking instructions.
- Return JSON only.
</boundaries>

<task>
Write one short note that helps the user use a little more of an ingredient within the already selected recipe set when that is realistic.
</task>
```

## 12.8 Edge Function code pattern

Use a shared helper for all Gemini JSON calls.

```ts
export async function callGeminiJson<T>({
  apiKey,
  model,
  systemInstruction,
  userPrompt,
  responseJsonSchema,
  thinkingLevel = "minimal",
  maxOutputTokens = 512,
}: {
  apiKey: string
  model: string
  systemInstruction: string
  userPrompt: string
  responseJsonSchema: Record<string, unknown>
  thinkingLevel?: "minimal" | "low" | "medium" | "high"
  maxOutputTokens?: number
}): Promise<T> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema,
          thinkingConfig: {
            thinkingLevel,
          },
          maxOutputTokens,
        },
      }),
    },
  )

  if (!res.ok) {
    throw new Error(`Gemini request failed: ${res.status} ${await res.text()}`)
  }

  const payload = await res.json()
  const text =
    payload?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join("") ?? ""

  return JSON.parse(text) as T
}
```

Guidance:

- do not set temperature unless benchmarking justifies it
- keep response schemas tight
- keep max output tokens small for UI-copy tasks
- keep prompts split by task instead of building one giant multipurpose prompt

## 13. Updated Codebase Scaffolding

```text
ZeroShelf/
  app/
    mobile/
      app/
      components/
      features/
        auth/
        onboarding/
        planner/
        recipes/
        grocery/
        active-plan/
        account/
      lib/
        api/
        state/
        types/

  supabase/
    migrations/
    functions/
      _shared/
        gemini.ts
        auth.ts
        schemas.ts
      recipe-embedding/
        index.ts
      query-embedding/
        index.ts
      recipe-explanation/
        index.ts
      recipe-source-normalize/
        index.ts
      report-recipe-source/
        index.ts
      request-plan-completion/
        index.ts

  packages/
    shared/
      src/
        schemas/
          ai.ts
          recipe.ts
          plan.ts
          grocery.ts
        scoring/
          compatibility.ts
        prompts/
          recipe_source_normalizer.system.txt
          compatibility_explainer.system.txt
          leftover_tip.system.txt
```

## 14. Updated SQL Schema

```sql
create extension if not exists pgcrypto;
create extension if not exists vector;
create extension if not exists pg_net;

create schema if not exists catalog;
create schema if not exists planner;
create schema if not exists billing;
create schema if not exists ops;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'source_status') then
    create type source_status as enum ('active', 'review_required', 'broken', 'removed');
  end if;
  if not exists (select 1 from pg_type where typname = 'meal_role') then
    create type meal_role as enum ('lunch', 'dinner', 'either');
  end if;
  if not exists (select 1 from pg_type where typname = 'appetite_profile') then
    create type appetite_profile as enum ('low', 'normal', 'high');
  end if;
  if not exists (select 1 from pg_type where typname = 'draft_status') then
    create type draft_status as enum ('active', 'ready_for_completion', 'completed', 'archived');
  end if;
  if not exists (select 1 from pg_type where typname = 'completion_status') then
    create type completion_status as enum ('queued', 'running', 'completed', 'failed', 'blocked_by_paywall', 'needs_repair');
  end if;
  if not exists (select 1 from pg_type where typname = 'plan_status') then
    create type plan_status as enum ('ready', 'active', 'archived', 'abandoned');
  end if;
  if not exists (select 1 from pg_type where typname = 'recipe_pick_source') then
    create type recipe_pick_source as enum ('user', 'system', 'swap');
  end if;
  if not exists (select 1 from pg_type where typname = 'task_status') then
    create type task_status as enum ('pending', 'done', 'skipped');
  end if;
  if not exists (select 1 from pg_type where typname = 'grocery_item_state') then
    create type grocery_item_state as enum ('to_buy', 'owned', 'verified_owned');
  end if;
  if not exists (select 1 from pg_type where typname = 'billing_plan') then
    create type billing_plan as enum ('free', 'premium');
  end if;
  if not exists (select 1 from pg_type where typname = 'source_report_status') then
    create type source_report_status as enum ('open', 'confirmed', 'dismissed');
  end if;
end
$$;

create or replace function ops.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists catalog.recipe_sources (
  id uuid primary key default gen_random_uuid(),
  source_name text not null,
  source_domain text not null,
  source_url text not null unique,
  canonical_url text,
  status source_status not null default 'active',
  last_http_status integer,
  last_checked_at timestamptz,
  last_content_hash text,
  broken_report_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists catalog.normalized_ingredients (
  id uuid primary key default gen_random_uuid(),
  canonical_name text not null unique,
  display_name text not null,
  ingredient_family text,
  package_unit_kind text,
  default_density numeric(12,4),
  default_piece_grams numeric(12,4),
  shelf_life_days_open numeric(8,2),
  shelf_life_days_unopened numeric(8,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists catalog.retail_skus (
  id uuid primary key default gen_random_uuid(),
  normalized_ingredient_id uuid not null references catalog.normalized_ingredients(id) on delete cascade,
  retailer_name text,
  sku_name text not null,
  external_sku_id text,
  package_quantity_base numeric(12,4) not null,
  package_base_unit text not null,
  aisle_label text,
  temp_zone text,
  last_known_price_cents integer,
  price_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists catalog.recipes (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references catalog.recipe_sources(id) on delete restrict,
  title text not null,
  summary text,
  image_url text,
  source_url text not null,
  source_name text not null,
  servings_default numeric(8,2),
  prep_time_minutes integer,
  cook_time_minutes integer,
  total_time_minutes integer,
  meal_role meal_role not null default 'either',
  batch_friendly boolean not null default false,
  meal_prep_score numeric(8,4) not null default 0,
  lunch_fit_score numeric(8,4) not null default 0,
  dinner_fit_score numeric(8,4) not null default 0,
  max_repeat_uses integer not null default 3,
  cuisine_tags text[] not null default '{}',
  dietary_tags text[] not null default '{}',
  equipment_tags text[] not null default '{}',
  is_selectable boolean not null default true,
  embedding vector(768),
  embedding_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists catalog.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references catalog.recipes(id) on delete cascade,
  position integer not null,
  raw_text text not null,
  normalized_ingredient_id uuid references catalog.normalized_ingredients(id) on delete set null,
  quantity_value numeric(12,4),
  quantity_unit text,
  normalized_quantity_base numeric(12,4),
  normalized_base_unit text,
  optional boolean not null default false,
  pantry_staple_candidate boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (recipe_id, position)
);

create table if not exists planner.presets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  name text not null,
  horizon_days integer not null check (horizon_days in (7, 14, 21)),
  target_recipe_count integer not null check (target_recipe_count > 0),
  eater_count integer not null check (eater_count > 0),
  appetite_profile appetite_profile not null default 'normal',
  cuisines text[] not null default '{}',
  dietary_tags text[] not null default '{}',
  excluded_tags text[] not null default '{}',
  max_prep_minutes integer,
  effort_level smallint check (effort_level between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists planner.preset_baseline_items (
  preset_id uuid not null references planner.presets(id) on delete cascade,
  item_name text not null,
  primary key (preset_id, item_name)
);

create table if not exists planner.preset_equipment (
  preset_id uuid not null references planner.presets(id) on delete cascade,
  equipment_name text not null,
  primary key (preset_id, equipment_name)
);

create table if not exists planner.inventory_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  preset_id uuid references planner.presets(id) on delete set null,
  raw_input_text text not null,
  parser_model text,
  parse_status text not null default 'queued',
  parsed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists planner.inventory_items (
  id uuid primary key default gen_random_uuid(),
  snapshot_id uuid not null references planner.inventory_snapshots(id) on delete cascade,
  normalized_ingredient_id uuid references catalog.normalized_ingredients(id) on delete set null,
  display_name text not null,
  quantity_value numeric(12,4),
  quantity_unit text,
  normalized_quantity_base numeric(12,4),
  normalized_base_unit text,
  confidence_score numeric(5,4),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists planner.plan_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  preset_id uuid not null references planner.presets(id) on delete restrict,
  status draft_status not null default 'active',
  target_recipe_count integer not null,
  selected_recipe_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists planner.plan_draft_recipes (
  draft_id uuid not null references planner.plan_drafts(id) on delete cascade,
  recipe_id uuid not null references catalog.recipes(id) on delete cascade,
  pick_source recipe_pick_source not null default 'user',
  selection_order integer not null,
  is_locked boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (draft_id, recipe_id)
);

create table if not exists planner.draft_recommendations (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references planner.plan_drafts(id) on delete cascade,
  recipe_id uuid not null references catalog.recipes(id) on delete cascade,
  rank integer not null,
  vector_distance numeric(12,8),
  compatibility_score numeric(12,8),
  shared_ingredient_score numeric(12,8),
  new_items_count integer,
  explanation_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists planner.completion_requests (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references planner.plan_drafts(id) on delete restrict,
  inventory_snapshot_id uuid references planner.inventory_snapshots(id) on delete set null,
  status completion_status not null default 'queued',
  planner_version text not null,
  request_hash text not null,
  failure_reason text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table if not exists planner.finished_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  preset_id uuid not null references planner.presets(id) on delete restrict,
  source_draft_id uuid not null references planner.plan_drafts(id) on delete restrict,
  completion_request_id uuid not null references planner.completion_requests(id) on delete restrict,
  status plan_status not null default 'ready',
  title text not null,
  horizon_days integer not null,
  target_recipe_count integer not null,
  selected_recipe_count integer not null,
  added_recipe_count integer not null default 0,
  estimated_meals_covered integer,
  estimated_total_cost_cents integer,
  reuse_score numeric(8,4),
  leftover_disclosure jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists planner.plan_recipes (
  plan_id uuid not null references planner.finished_plans(id) on delete cascade,
  recipe_id uuid not null references catalog.recipes(id) on delete restrict,
  pick_source recipe_pick_source not null,
  sort_order integer not null,
  batch_multiplier numeric(8,2) not null default 1,
  estimated_servings numeric(8,2),
  estimated_meal_uses integer,
  explanation_json jsonb not null default '{}'::jsonb,
  leftover_tip_json jsonb not null default '{}'::jsonb,
  primary key (plan_id, recipe_id)
);

create table if not exists planner.plan_blocks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references planner.finished_plans(id) on delete cascade,
  sort_order integer not null,
  label text not null,
  block_kind text not null,
  meal_role meal_role,
  recipe_id uuid references catalog.recipes(id) on delete set null,
  start_day_index integer,
  end_day_index integer,
  explanation text,
  created_at timestamptz not null default now()
);

create table if not exists planner.plan_tasks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references planner.finished_plans(id) on delete cascade,
  related_block_id uuid references planner.plan_blocks(id) on delete set null,
  sort_order integer not null,
  title text not null,
  details text,
  est_minutes integer,
  status task_status not null default 'pending',
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists planner.grocery_lists (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null unique references planner.finished_plans(id) on delete cascade,
  estimated_total_cost_cents integer,
  market_accuracy_score numeric(8,4),
  created_at timestamptz not null default now()
);

create table if not exists planner.grocery_list_items (
  id uuid primary key default gen_random_uuid(),
  grocery_list_id uuid not null references planner.grocery_lists(id) on delete cascade,
  normalized_ingredient_id uuid references catalog.normalized_ingredients(id) on delete set null,
  sku_id uuid references catalog.retail_skus(id) on delete set null,
  display_name text not null,
  quantity_display text not null,
  aisle_label text,
  temp_zone text,
  item_state grocery_item_state not null default 'to_buy',
  purchase_required boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists billing.user_entitlements (
  owner_id uuid primary key,
  plan billing_plan not null default 'free',
  free_completed_plan_count integer not null default 0,
  free_completed_plan_limit integer not null default 1,
  premium_current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists ops.recipe_embedding_jobs (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references catalog.recipes(id) on delete cascade,
  status text not null default 'queued',
  attempt_count integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (recipe_id)
);

create table if not exists ops.recipe_source_reports (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references catalog.recipes(id) on delete cascade,
  owner_id uuid,
  status source_report_status not null default 'open',
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists ops.recipe_source_checks (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references catalog.recipe_sources(id) on delete cascade,
  http_status integer,
  content_hash text,
  check_status text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_recipes_source on catalog.recipes(source_id);
create index if not exists idx_recipe_ingredients_recipe on catalog.recipe_ingredients(recipe_id);
create index if not exists idx_drafts_owner on planner.plan_drafts(owner_id, updated_at desc);
create index if not exists idx_finished_plans_owner on planner.finished_plans(owner_id, created_at desc);
create index if not exists idx_embedding_jobs_status on ops.recipe_embedding_jobs(status, updated_at);
create index if not exists idx_source_reports_recipe on ops.recipe_source_reports(recipe_id, created_at desc);

-- Prefer HNSW when available. Fall back to IVFFlat if needed in your environment.
create index if not exists idx_recipes_embedding_hnsw
  on catalog.recipes
  using hnsw (embedding vector_cosine_ops);

create or replace function catalog.format_recipe_embedding_text(p_recipe_id uuid)
returns text
language sql
stable
as $$
  with recipe_row as (
    select r.id, r.title, r.meal_role, r.cuisine_tags
    from catalog.recipes r
    where r.id = p_recipe_id
  ),
  ingredient_row as (
    select
      ri.recipe_id,
      string_agg(
        coalesce(ni.canonical_name, ri.raw_text),
        ', ' order by ri.position
      ) as ingredient_text
    from catalog.recipe_ingredients ri
    left join catalog.normalized_ingredients ni
      on ni.id = ri.normalized_ingredient_id
    where ri.recipe_id = p_recipe_id
    group by ri.recipe_id
  )
  select
    concat_ws(
      E'\n',
      'title: ' || rr.title,
      'meal_role: ' || rr.meal_role::text,
      'cuisines: ' || array_to_string(rr.cuisine_tags, ', '),
      'ingredients: ' || coalesce(ir.ingredient_text, '')
    )
  from recipe_row rr
  left join ingredient_row ir on ir.recipe_id = rr.id;
$$;

create or replace function ops.enqueue_recipe_embedding_job(p_recipe_id uuid)
returns void
language plpgsql
as $$
declare
  request_id bigint;
begin
  insert into ops.recipe_embedding_jobs (recipe_id, status)
  values (p_recipe_id, 'queued')
  on conflict (recipe_id) do update
    set status = 'queued',
        last_error = null,
        updated_at = now();

  begin
    select net.http_post(
      url := current_setting('app.settings.recipe_embedding_edge_url', true),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.service_token', true)
      ),
      body := jsonb_build_object('recipe_id', p_recipe_id)
    )
    into request_id;
  exception
    when others then
      -- Queue is still durable. Background retry can pick this up.
      null;
  end;
end;
$$;

create or replace function ops.trg_recipe_embedding_from_recipe()
returns trigger
language plpgsql
as $$
begin
  perform ops.enqueue_recipe_embedding_job(new.id);
  return new;
end;
$$;

create or replace function ops.trg_recipe_embedding_from_ingredient()
returns trigger
language plpgsql
as $$
declare
  target_recipe_id uuid;
begin
  target_recipe_id := coalesce(new.recipe_id, old.recipe_id);
  perform ops.enqueue_recipe_embedding_job(target_recipe_id);
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_recipe_embedding_from_recipe on catalog.recipes;
create trigger trg_recipe_embedding_from_recipe
after insert or update of title, summary, meal_role, cuisine_tags
on catalog.recipes
for each row
execute function ops.trg_recipe_embedding_from_recipe();

drop trigger if exists trg_recipe_embedding_from_ingredient on catalog.recipe_ingredients;
create trigger trg_recipe_embedding_from_ingredient
after insert or update or delete
on catalog.recipe_ingredients
for each row
execute function ops.trg_recipe_embedding_from_ingredient();

create or replace function public.match_recipes(
  query_embedding vector(768),
  match_count integer default 20
)
returns table (
  recipe_id uuid,
  title text,
  source_url text,
  meal_role meal_role,
  vector_distance double precision
)
language sql
stable
as $$
  with ranked as (
    select
      r.id as recipe_id,
      r.title,
      r.source_url,
      r.meal_role,
      (r.embedding <=> query_embedding) as vector_distance
    from catalog.recipes r
    join catalog.recipe_sources s on s.id = r.source_id
    where r.embedding is not null
      and r.is_selectable = true
      and s.status = 'active'
    order by r.embedding <=> query_embedding
    limit greatest(match_count * 5, 50)
  )
  select *
  from ranked
  order by vector_distance asc
  limit match_count;
$$;

create trigger trg_recipe_sources_updated_at
before update on catalog.recipe_sources
for each row execute function ops.set_updated_at();

create trigger trg_normalized_ingredients_updated_at
before update on catalog.normalized_ingredients
for each row execute function ops.set_updated_at();

create trigger trg_retail_skus_updated_at
before update on catalog.retail_skus
for each row execute function ops.set_updated_at();

create trigger trg_recipes_updated_at
before update on catalog.recipes
for each row execute function ops.set_updated_at();

create trigger trg_recipe_ingredients_updated_at
before update on catalog.recipe_ingredients
for each row execute function ops.set_updated_at();

create trigger trg_presets_updated_at
before update on planner.presets
for each row execute function ops.set_updated_at();

create trigger trg_plan_drafts_updated_at
before update on planner.plan_drafts
for each row execute function ops.set_updated_at();

create trigger trg_finished_plans_updated_at
before update on planner.finished_plans
for each row execute function ops.set_updated_at();

create trigger trg_billing_user_entitlements_updated_at
before update on billing.user_entitlements
for each row execute function ops.set_updated_at();

create trigger trg_recipe_embedding_jobs_updated_at
before update on ops.recipe_embedding_jobs
for each row execute function ops.set_updated_at();
```

## 15. Edge Functions

### `recipe-embedding`

Responsibilities:

- load the recipe row
- call `catalog.format_recipe_embedding_text`
- request `gemini-embedding-2` with `outputDimensionality = 768`
- update `catalog.recipes.embedding`
- set `embedding_updated_at`
- mark job status

### `query-embedding`

Responsibilities:

- build a query string from the draft or raw search text
- request a query embedding
- return the vector or invoke recommendation refresh

### `recipe-explanation`

Responsibilities:

- accept deterministic facts
- call Gemini with structured output
- return explanation JSON for:
  - compatibility reasons
  - system-added recipe reasons
  - swap reasons
  - leftover-use notes

### `recipe-source-normalize`

Responsibilities:

- accept source page content and metadata
- call Gemini structured extraction when raw parsing is incomplete
- return a typed normalized recipe payload

### `report-recipe-source`

Responsibilities:

- insert `ops.recipe_source_reports`
- increment broken-report counters
- create a health-check task

### `request-plan-completion`

Responsibilities:

- verify entitlement
- block if free-plan limit is exhausted
- create `planner.completion_requests`
- synchronously call Gemini structured output with the constrained completion payload
- validate and clamp added recipe ids
- build the final grocery list from normalized ingredients and SKU metadata
- persist finished plan rows, blocks, tasks, swaps, and leftovers
- return `requestId` and `planId`

## 16. Completion Function Design

There is no separate worker service in the MVP architecture.

`request-plan-completion` is the completion runtime.

## 16.1 Completion stages

1. Load preset, draft, pantry snapshot, and candidate recipes.
2. Validate paywall state and draft integrity.
3. Build the constrained completion JSON payload.
4. Call Gemini with structured output.
5. Enforce locked-pick and recipe-count rules in TypeScript.
6. Aggregate grocery quantities from normalized ingredients.
7. Estimate package counts and total cost from retail SKU metadata.
8. Persist the finished plan, tasks, blocks, grocery list, and swap suggestions.
9. Mark `planner.completion_requests` completed or failed for idempotency and auditability.

## 16.2 Example completion sketch

```ts
const model = await callGeminiJson<CompletionOutput>({
  systemInstruction: completionPrompt,
  userPrompt: JSON.stringify(completionInput, null, 2),
  responseJsonSchema: completionSchema,
  model: "gemini-3-flash-preview",
  thinkingLevel: "low",
  maxOutputTokens: 3072
})

const addedRecipeIds = model.added_recipe_ids
  .filter((recipeId) => candidateIds.has(recipeId))
  .slice(0, slotsRemaining)

const finalRecipes = [
  ...selectedRecipes,
  ...addedRecipeIds.map((recipeId) => candidateById.get(recipeId)!)
]

const groceryRows = buildGroceryRows(finalRecipes, pantryItems, skuRows)

const planId = await persistCompletion({
  requestId,
  draft,
  finalRecipes,
  groceryRows,
  model
})
```

The important boundary is:

- Gemini may choose from the allowed recipe set and draft UI copy
- Gemini may not invent recipe ids, grocery rows, prices, ownership, or persisted state

## 17. RLS Guidance

Enable RLS on every exposed table.

Practical model:

- owners can access their own presets, drafts, plans, pantry snapshots, and entitlements
- catalog tables can be read broadly if the app model allows it
- ops tables should not be exposed to normal clients
- `security definer` functions should live outside exposed schemas if used

Keep operational tables private wherever possible.

## 18. Testing Strategy

## 18.1 Catalog and ingestion tests

- source page with clean JSON-LD
- source page with missing fields
- broken URL
- user broken-report flow

## 18.2 Embedding automation tests

- insert recipe -> queued job created
- ingredient update -> job requeued
- embedding success -> vector written
- edge-function failure -> job remains retryable

## 18.3 Recommendation tests

- draft with strong ingredient overlap returns obvious compatible recipes
- draft excludes broken-source recipes
- pantry-aware premium mode promotes pantry-using recipes

## 18.4 Completion tests

- target recipe count reached exactly
- user picks are never silently removed
- small leftover is disclosed, not hidden
- swap mode triggers when leftover exceeds threshold
- premium pantry snapshot reduces grocery quantities

## 18.5 Active-plan tests

- start plan
- mark tasks complete
- finish early
- archive and retain history

## 19. Delivery Phases

### Phase 0: reset the guide and language

- remove `Kitchen Logistics` from user-facing product copy
- align data model to the stitched UX
- lock the external-recipe policy

### Phase 1: catalog foundation

- recipe source tables
- normalized recipe and ingredient tables
- source-reporting flow
- curated import path

### Phase 2: vector and recommendation foundation

- `pgvector`
- embedding columns
- trigger-based embedding jobs
- `query-embedding`
- `match_recipes`
- draft recommendations

### Phase 3: synchronous completion flow

- `request-plan-completion` Edge Function
- completion request idempotency flow
- package-aware grocery builder
- swap builder
- leftover-disclosure logic

### Phase 4: finished-plan and active-plan MVP

- plan details
- grocery manifest
- relative schedule blocks
- active-plan tasks
- finish-early archive flow

### Phase 5: premium gating

- free-plan entitlement tracking
- premium pantry snapshots
- paywall after first completed plan

### Phase 6: later expansions

- affiliate push-to-cart
- richer price integrations
- broader pantry intelligence

The removed future concepts do not belong in MVP planning documents again unless you explicitly restore them.

## 20. What The Coding Agent Should Build First

1. Replace the current guide and schema assumptions with the model in this document.
2. Implement the core catalog, source, preset, draft, and billing tables.
3. Implement `pgvector`, the embedding job queue, and the embedding triggers.
4. Implement the `recipe-embedding` and `query-embedding` Edge Functions.
5. Build a curated recipe import path that stores source URLs and normalized ingredients.
6. Build draft recommendation retrieval with vector oversampling plus deterministic reranking.
7. Implement the synchronous completion Edge Function with exact recipe-count enforcement.
8. Persist finished plans, plan recipes, blocks, tasks, and grocery items.
9. Add the broken-source reporting flow.
10. Add active-plan progress and finish-early archiving.

## 21. Final Recommendation

The clean MVP is:

- curated external recipe catalog
- reusable preset onboarding
- draft-based recipe selection
- pgvector retrieval with Gemini embeddings
- Gemini-assisted completion inside Supabase Edge Functions
- one free completed plan
- premium pantry-aware planning after that
- relative active-plan tracking

Do not re-expand MVP into a general pantry-management platform.

Do not reintroduce explicit lunch and dinner coverage controls until the product actually needs them.

Keep ZeroShelf focused on one thing:

`help the user pick recipes they like and make the rest fit together with minimal waste.`
