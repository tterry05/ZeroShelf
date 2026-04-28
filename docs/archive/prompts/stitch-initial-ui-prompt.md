# Stitch Prompt: ZeroShelf Initial UI + UX Generation

You are designing the first high-fidelity mobile app concept and interactive prototype for `ZeroShelf`.

This should not be a shallow visual mock. I need a believable mobile product concept with rich fake data, realistic edge cases, and enough interaction detail that I can judge whether the core product loop actually works.

Generate a polished Android-first concept that would still translate cleanly to a premium React Native cross-platform app later.

## What ZeroShelf is

ZeroShelf is a grocery-first meal planning app where the user selects recipes they actually want, and the system helps those choices fit together into a low-waste plan.

The core promise is:

`Pick recipes you genuinely want to eat, then let the app guide you toward other recipes that fit those choices and help use up the groceries across the full plan.`

This is not:

- a generic recipe discovery app
- a snack planner
- a social food app
- an AI chat assistant
- a recipe-hosting platform
- a browse-random-sets experience

It is a meal-planning system focused on:

- reusable planning presets
- user-led recipe selection
- compatibility-aware recipe suggestions
- ingredient reuse across multiple meals
- package-aware shopping logic
- believable cost and nutrition guidance
- clear multi-week planning structure
- strong trust around what is already owned versus what must be bought

## Very important product framing

The user should feel like they are building a plan with control, not being forced to accept a prebuilt bundle.

The interface should repeatedly make these truths obvious:

- `I pick recipes I actually like`
- `The app only shows recipes that fit my current plan`
- `My plan gets smarter as I add recipes`
- `One recipe can cover multiple lunches or dinners`
- `These groceries are meant to support the whole plan`
- `These items are already covered by my kitchen baseline or pantry`
- `The app can finish the remaining coverage for me`
- `The app links out to original recipe sources`

## Founder pivot that must be reflected directly in the design

Use this flow as the backbone of the prototype:

1. User lands on a welcome screen with only two clear choices:
   - `Sign in with Google`
   - `Continue as guest`
2. Continuing as guest starts onboarding immediately.
3. The onboarding flow creates a reusable `preset`, not a one-time dated grocery trip.
4. After onboarding, the user enters a recipe-selection flow instead of being shown pre-generated recipe sets.
5. The user selects recipes they like.
6. The system only surfaces additional recipes that are compatible with the current draft.
7. Compatibility should feel based on:
   - ingredients already in the draft
   - cuisine and taste fit
   - time and effort fit
   - whether the recipe helps use up groceries efficiently
8. Once the user has selected enough anchor recipes, the app can help `Finish my plan` by filling remaining meals.
9. The final plan should clearly separate:
   - recipes the user picked
   - recipes the app added to complete the plan
10. If the user choices cannot support the no-leftover goal cleanly, the UI should suggest swaps or adjustments instead of forcing the user to start over.

## Product truths the UI must make unmistakable

The interface must make these things obvious without long explanatory copy:

- the app plans `full meal plans`, not isolated recipes
- the user defines meals over `1, 2, or 3 weeks`
- lunch and dinner coverage are specified separately
- the user also chooses how many distinct lunch recipes and dinner recipes they want to make
- household size is handled by `adults`, `teens`, and `children`
- recipe choices are anchored to a specific preset
- the system is narrowing recipes based on what already fits the draft
- grocery planning is still the center of the product
- planned servings across multiple days are okay; ingredient leftovers are what the app is trying to eliminate
- already-owned ingredients must be visually treated differently
- premium unlocks deeper pantry-aware planning, not cosmetic perks
- the app never hosts the source recipe instructions as the main product

## Very important design direction

Make the design unique, but not loud or overdesigned.

This run should continue using the newer, cleaner direction rather than a warm editorial pantry aesthetic.

The visual system should feel like:

- `modern grocery systems`
- `premium supermarket wayfinding`
- `calm food logistics with precision`

### Aesthetic goals

- cool mineral or soft stone backgrounds
- charcoal, deep navy, or graphite typography
- restrained accents like citrus, muted red-orange, or produce-sticker green used sparingly
- structured tiles, scan lines, aisle-marker cues, and subtle wayfinding details
- crisp data strips, compact badges, and clean modular spacing
- a slightly more technical, retail-aware feel without becoming sterile
- premium and intentional, but still approachable for a household product

### Avoid

- purple-on-white AI app styling
- generic round-card startup UI
- cute cartoon grocery aesthetics
- fake AI chat bubble UI
- social-media-feed behavior
- empty screens with placeholder content
- rustic farmhouse styling
- scrapbook or recipe-journal styling
- overly soft organic blobs
- using the words `ledger` or `larder` anywhere in the product naming or UI copy

## Information architecture

The product should revolve around three main bottom-nav areas:

1. `Planner`
2. `Grocery`
3. `Account`

Within `Planner`, the user should be able to:

- see the currently selected preset
- switch presets
- create a new preset
- duplicate and modify a preset
- browse compatible recipes for the current draft
- review selected recipes
- ask the app to finish the plan
- inspect the finalized plan
- revisit an active plan

It is acceptable to split the planner area into a few connected screens as long as the hierarchy is obvious.

## Core screens to generate

Generate a coherent mobile app concept and interactive flow with the following screens. Each screen should contain realistic example content and believable fake data.

### 1. Welcome / sign-in

Requirements:

- simple, premium first impression
- clear value proposition centered on reducing food waste through better-fitting recipe choices
- `Sign in with Google`
- `Continue as guest`
- continuing as guest should clearly lead straight into onboarding
- no profile-photo or avatar-heavy framing

### 2. Onboarding Page 1: Define the Scope

This screen defines the planning need.

Include:

- `Plan duration` with options for `1 week`, `2 weeks`, and `3 weeks`
- a short explanation that longer plans create more ingredient variety and meal variety
- `Meal coverage` with separate controls for:
  - `Lunch`
  - `Dinner`
- each meal type should require a total coverage quantity based on the chosen duration
- communicate that users can choose up to one serving event per meal type per day
- a second control for each meal type that asks how many distinct recipes they want to make
- make it obvious that this is about cooking cadence, for example:
  - `5 lunches covered by 2 lunch recipes`
  - `Recipe A covers Mon-Wed, Recipe B covers Thu-Fri`
- include plain-language framing around not needing to cook every day
- `Household size` using:
  - adults
  - teens
  - children
- avoid gendered household controls like adult male or adult female
- clear progress indicator

The screen should feel structured and practical, not like a generic questionnaire.

### 3. Onboarding Page 2: Preferences

This screen defines food fit and cooking fit.

Include:

- `Cuisine types` with a broad, expressive list such as:
  - Mexican
  - American
  - Italian
  - Mediterranean
  - Indian
  - Thai
  - Chinese
  - Japanese
  - Korean
  - Vietnamese
  - Middle Eastern
  - Southern
  - BBQ / grilled
  - quick skillet meals
  - sheet pan meals
  - cozy / hearty
  - fresh / light
- `Dietary boundaries`
  - gluten-free
  - tree nut allergy
  - dairy-free
  - pescatarian
  - egg allergy
  - shellfish allergy
- `Time`
  - average cook time range
  - maximum cook time limit
- `Effort`
  - one 5-step spectrum from `Frozen Food` to `5 Star Meal`

Trust note:

- include a calm but visible reminder that users should still review ingredients and original recipe sources for allergy and dietary safety

### 4. Onboarding Page 3: Kitchen Baseline

This screen should make kitchen assumptions explicit.

Include:

- common ingredients the user usually has, such as:
  - oil
  - salt
  - pepper
  - butter
  - flour
  - rice
  - common spices
  - condiments
- a clear distinction between:
  - `baseline items I almost always have`
  - `items that still need to be purchased for this plan`
- `Cooking equipment` selection, such as:
  - microwave
  - oven
  - stovetop
  - grill
  - flat top
  - air fryer
  - slow cooker
  - blender

This screen should make it obvious that available equipment affects which recipes the app can recommend.

### 5. Onboarding Page 3.5: Current Ingredients (Premium)

This is a premium-only screen and should be treated as a meaningful upgrade.

Requirements:

- premium users can enter free text describing ingredients they currently have and approximate size or quantity
- free users should see the value clearly explained, but the input should be locked
- explain that this helps the app prioritize recipes that use ingredients already on hand
- make it clear that the free-text inventory is parsed into structured pantry data for planning
- the premium lock should feel aspirational and useful, not punitive

### 6. Onboarding Page 4: Save Plan

This is the preset save and handoff into recipe selection.

Include:

- preset name input
- short, useful summary of the configuration
- examples of reusable preset naming like:
  - `2 Week Normal Week`
  - `1 Week Extra Takeout`
  - `3 Week Budget Push`
- make it clear that this is a reusable planning configuration, not a dated grocery run

CTA behavior:

- if the user came through guest mode for their first run, show `Create account & start selecting`
- if the user is already signed in, show `Save configuration & start selecting`

### 7. Page 5: Main Planner / recipe discovery

This is a bottom-nav destination and one of the most important screens.

The planner should feel like a premium guided recipe builder.

Requirements:

- top area that clearly shows:
  - selected preset name
  - ability to switch presets
  - create new preset
  - duplicate and edit preset
- how many lunch and dinner coverages are still open
- how many lunch and dinner recipe picks are still open
- a visible `Selected recipes` row, tray, or stack
- a main discovery feed of recipes that fit the current draft
- recipe cards should include:
  - image
  - title
  - short description
  - meal type
  - time
  - cost per serving
  - calories
  - one or more `Why this fits` reasons, such as:
    - `Uses cilantro already in your draft`
    - `Fits your 30-minute dinner target`
    - `Pairs with your taco ingredients`
    - `Helps finish the sour cream package`
    - `Same flavor lane, different meal`
    - `Good for 3 make-ahead lunches`
    - `Covers multiple dinners with one cook session`
- include filtering controls for things like:
  - cost per serving
  - calories
  - time
  - effort
  - cuisine mix

Important:

- this should not feel like random recipe discovery
- it should feel like the feed is getting smarter as the user selects recipes

### 8. Page 6: Selected recipes / draft plan builder

This screen should help the user understand the current plan draft.

Include:

- selected recipes grouped by lunch and dinner if useful
- which selections are `locked by you`
- how much meal coverage each selected recipe is likely to cover
- how many recipe picks remain open
- how much coverage still remains open
- a rough grocery impact summary
- reuse signals such as:
  - shared proteins
  - shared produce
  - pantry items already applied
- ability to remove or swap a recipe
- strong `Finish my plan` CTA

This screen should make the partial-plan state feel exciting rather than incomplete.

### 9. Page 6.5: Recipe detail from discovery

When a user opens a recipe before selecting it, the app should explain why it fits the current draft.

Requirements:

- image
- title
- short internal description
- meal type
- how many meal occasions it is likely to cover well
- ingredients preview
- time and calories
- `Why this fits your plan` section
- `Potential grocery reuse` section
- `Meal prep fit` or `Batch cooking fit` section
- outbound `View full recipe` link
- primary action:
  - `Add to plan`

This should feel like a compatibility-aware recipe detail page, not a static recipe page.

### 10. Page 7: Finished plan details

This screen appears after the user taps `Finish my plan`.

Requirements:

- clearly distinguish:
  - recipes selected by the user
  - recipes added by the app to complete the plan
- prominently show:
  - preset name
  - plan title
  - short summary
  - total meals covered
  - total grocery estimate
  - average cost per serving
  - average calories
  - ingredient reuse across the full plan
  - items already covered by kitchen baseline or pantry
- show the full ordered meal list
- show how many lunches or dinners each recipe is covering
- make the schedule feel like a real batch plan, for example:
  - `Chicken taco bowls cover Mon-Wed lunches`
  - `Turkey chili covers Thu-Fri lunches`
- include a `Why this plan works` section
- if helpful, show gentle explanations like:
  - `Your selected taco bowls and enchilada bake share peppers, cilantro, and sour cream`
  - `The app added tortilla soup to help finish the broth and herbs`

Important:

- the app should feel helpful, not like it overrode the user
- the plan should feel like it was completed around the user's taste

### 11. Page 7.25: Incompatibility / swap suggestions

This is a critical state.

If the user-selected recipes cannot cleanly support the no-leftover goal, show a smart adjustment screen rather than failing hard.

Include:

- short explanation of the issue
- one or more proposed swaps
- what each swap fixes
- if relevant, explain when a swap improves batch coverage, not just ingredient reuse
- ability to keep current picks and accept a disclosed small leftover if appropriate
- ability to return to recipe discovery without losing the whole draft

This screen is important because it addresses the exact pain point that caused the pivot.

### 12. Page 7.5: Recipe screen

This page opens from either discovery or the finished plan.

Include:

- recipe image
- title
- short internal description
- meal type
- ingredient list
- brief metadata such as time, calories, or servings if useful
- clear `View full recipe` outbound CTA

This screen should feel like a preview and handoff, not a full in-app recipe experience.

### 13. Page 8: Grocery page

This is still the product core and must feel exceptionally well-designed.

Requirements:

- detailed grocery list with practical units like ounces, pounds, counts, jars, or bunches
- strong scanability
- item-level check states
- `Complete shopping` action that can be used at any time
- export grocery list as text or email
- clearly mark ingredients that were already covered by:
  - kitchen baseline
  - current pantry items
- if useful, visually distinguish groceries that were driven by:
  - user-selected recipes
  - app-completed recipes
- show if helpful:
  - which meals depend on each grocery item
  - which items are reused across multiple meals
  - which items should be used earlier in the plan

The grocery page should feel like the heart of the product promise.

### 14. Active plan / progress state

Show how the plan behaves after it has been started.

Include:

- current active plan
- meal completion progress
- shopping progress
- ability to mark meals done
- ability to end the plan early
- sense of where the user is inside the overall schedule

This can be a dedicated screen, a planner state, or a strong module inside the planner area, but it must be clearly represented in the prototype.

### 15. Paywall

The paywall should appear after free usage has hit the limit.

Product framing:

- free users can build a draft and complete a limited number of finished plans
- premium unlocks more completed plans, pantry-aware planning, and richer ingredient reuse

Requirements:

- premium pantry-aware planning
- current ingredients parsing and smarter ingredient reuse
- stronger draft intelligence
- strong framing around saving money by reducing waste
- monthly, 3-month, and yearly pricing
- elegant tone, not spammy

### 16. Page 9: Account

Keep this practical and minimal.

Include:

- subscription management
- saved presets
- active plan summary
- plan history
- support and policy links
- delete account
- delete account data

Do not emphasize social identity, profile photos, or decorative profile content.

## Critical UX behavior to make obvious

The prototype should clearly communicate these rules:

- guests can start onboarding immediately
- guests must convert before first real plan completion if that is the chosen funnel
- presets are reusable planning templates
- users select recipes first
- users choose both total meal coverage and how many distinct recipes they want to cook
- the system then narrows to recipes that fit the draft
- the app can finish the remaining coverage
- one selected recipe can intentionally cover multiple days
- user-selected recipes are treated differently from app-added recipes
- if the selections are difficult to reconcile, the app suggests swaps rather than starting from zero
- grocery items already owned should be visually distinct from grocery items to buy
- premium current-ingredient planning is different from simple baseline pantry assumptions

## States to include

Please include meaningful UI states where relevant:

- guest onboarding state
- signed-in onboarding completion state
- premium locked current-ingredients screen
- empty draft state
- partially built draft state
- coverage-complete but recipe-mix-incomplete state
- no compatible recipes state
- finishing plan loading state
- exact-fit finished plan state
- swap-suggestion state
- active plan in progress
- completed plan
- ended early plan
- grocery item checked off
- grocery item already owned
- trust or review note for dietary boundaries

## Interaction and prototype depth

Do not optimize for minimalism at the expense of clarity.

I want:

- multiple populated recipe examples
- clear difference between `selected by you` and `added to complete the plan`
- visible compatibility reasoning
- visible coverage reasoning like `covers 3 lunches`
- believable grocery and meal data
- richer draft-builder modules
- visible filter interactions
- enough drill-down to feel the full workflow

The prototype should feel dense enough that I can evaluate whether this product is viable, not just whether it is pretty.

## Content guidance

Use realistic fake content for:

- preset names
- recipe names
- compatibility reasons
- batch coverage examples
- plan titles
- short summaries
- cuisine mixes
- calories
- time ranges
- grocery items
- prices
- reused ingredient labels
- household examples

Avoid lorem ipsum. The content should feel like a real launch candidate.

Do not use the words `ledger` or `larder` in screen names, labels, section headers, feature names, marketing copy, or generated examples.

## Final output expectations

Generate a polished, premium-feeling mobile app concept that includes:

- a strong and distinctive visual system
- a clear reusable preset model
- a believable guest-to-account conversion flow
- a recipe-first plan building experience
- clear meal-coverage and recipe-target controls
- strong compatibility-aware recipe discovery
- a clear `Finish my plan` interaction
- a highly trustworthy grocery list experience
- premium pantry-aware planning behavior
- clear active-plan states
- enough realistic fake data to judge the product end to end

Do not give me a generic recipe app. Make this feel like a product built around user-selected recipes, grocery precision, ingredient reuse, and reduced waste across a complete multi-week meal plan.
