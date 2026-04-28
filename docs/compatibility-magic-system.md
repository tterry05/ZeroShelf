# ZeroShelf Compatibility Magic System

This is the current design of the recommendation system that is meant to feel like the product's signature feature.

The user problem is not:

- "show me more recipes"

The real problem is:

- "help me keep picking recipes I actually want"
- "guide me toward recipes that reuse the same groceries"
- "do not make the plan feel repetitive"
- "do not leave me with half-used packages everywhere"

So the system is now designed around this promise:

`same grocery base, different meals, fewer stranded packages`

## What the user should feel

If the user picks:

- a chicken rice bowl
- a creamy taco skillet

ZeroShelf should not just recommend:

- another random chicken dinner
- another random rice bowl

It should lean toward recipes that:

- share onions, lime, cilantro, Greek yogurt, tortillas, rice, beans, chicken, broth, or similar overlapping ingredients
- still change the meal shape enough to feel worth cooking
- make the grocery list cleaner instead of wider

The user should feel:

- "this still looks like food I would choose"
- "it understands the groceries I am already committing to"
- "it is helping me branch without making the week boring"

## Current implementation

The current system is now split into three layers.

### 1. Dual embeddings

Each recipe now gets two Gemini embeddings:

- `embedding`
  - style embedding
  - built from title, meal role, cuisines, dietary tags, dish types, goal tags, source category / area, and ingredient context
- `ingredient_embedding`
  - ingredient-base embedding
  - built from the normalized ingredient list only

This matters because one blended embedding was too fuzzy. It could confuse:

- same ingredients
- same cuisine
- same mood
- same dish shape

Now ZeroShelf can separately ask:

- what uses the same grocery base?
- what feels like a compatible browse fit?

### 2. Canonical Postgres ranking

The app and the completion function both depend on the same Postgres RPC:

- `rank_recipe_candidates(...)`

That RPC:

- pulls candidates from both vector spaces
- adds fallback candidates when vector coverage is thin
- scores every candidate deterministically

The current ranking rewards:

- ingredient overlap with the selected draft
- overlap with premium pantry ingredients
- complementary variety
  - same ingredients, different dish shape
- better package utilization
- cuisine alignment
- goal-tag alignment
- meal-prep value

The current ranking penalizes:

- too many new items
- near-duplicate picks
  - same ingredient base
  - same dish type
  - too-close style distance

### 3. Bounded Gemini completion

Gemini does not invent the plan from scratch.

It gets:

- the locked user picks
- the already ranked candidate list
- deterministic facts per candidate
  - ingredient overlap
  - pantry overlap
  - new item count
  - complementary variety score
  - package fit score
  - compatibility score

Gemini is used to:

- choose from the bounded candidate set
- preserve user intent
- write structured plan output
- write reasons and leftover disclosures

Gemini is not used to:

- search the catalog directly
- invent arbitrary recipe ids
- decide auth or permissions
- calculate grocery arithmetic from nothing

## Why this is better than the previous version

The previous version was:

- one recipe embedding
- vector retrieval
- app-side reranking

That was workable, but it still blended:

- ingredient similarity
- recipe vibe
- meal structure

The new version is stronger because it explicitly models the two things users actually care about:

1. keep the groceries tight
2. keep the meals varied enough to stay appealing

## Current tuning levers

If the app feels too repetitive, adjust:

- duplicate penalty
- complementary variety bonus
- style-distance weight

If the app feels too broad and starts drifting away from the selected groceries, adjust:

- ingredient-distance weight
- ingredient-overlap weight
- package-fit weight
- new-item penalty

If the app feels too pantry-driven for free users, adjust:

- premium pantry overlap weight

## What still needs tuning with real data

The system is implemented and pushed live, but it still needs tuning once the real catalog is loaded.

The most important calibration checks are:

- does `ingredient_embedding` actually cluster recipes around shared grocery bases?
- does the complementary-variety bonus surface different meal shapes instead of duplicates?
- does package-fit scoring meaningfully reduce tiny leftover packages?
- do high-protein / meal-prep / budget searches still stay aligned with user browse intent?

## Practical acceptance test

Once the real catalog is loaded, the system is doing its job if a user can:

1. pick one or two recipes they genuinely like
2. see recommendations that clearly share grocery DNA
3. still feel like those recommendations are different meals
4. finish a plan without the grocery list exploding

That is the product magic ZeroShelf needs.
