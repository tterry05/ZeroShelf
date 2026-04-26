# Stitch Prompt: ZeroShelf Initial UI + UX Generation

You are designing the first high-fidelity mobile app concept and interactive prototype for `ZeroShelf`.

This should not be a shallow visual mock. I need a design concept with rich fake data, believable screens, and enough interaction detail that I can actually judge whether the product flow works.

## What ZeroShelf is

ZeroShelf is a grocery-first meal planning app built around `recipe sets`.

The core promise is:

`Plan a multi-meal set whose groceries are intentionally chosen to be used across the full set, so users waste less food and stop ending up with random leftover ingredients.`

This is not a generic recipe discovery app.

This is not a snack planner.

This is not a recipe-hosting platform.

It is a meal-planning system focused on:

- multi-meal planning
- grocery efficiency
- ingredient reuse across meals
- package-aware grocery buying
- believable cost estimates
- clear plan structure over 1 to 2 weeks

## Very important product framing

The app should feel like:

- `This is your 2-week meal plan`
- `This is how many meals and servings it covers`
- `These meal sets belong together`
- `These are the groceries to buy`
- `These are the meals in the recommended order`
- `These are the ingredients you already said you have`

The design should make the user feel like they are selecting a complete system, not browsing isolated recipes.

## Founder feedback that must be applied

Use all of the following directly in the design:

### 1. Meals only

Do not include snacks anywhere in the experience.

Only plan:

- lunches
- dinners
- or both

### 2. Diet exclusions must be handled carefully

Because this app deals with dietary exclusions and food preferences, the UI must communicate caution and trust.

The product should make it clear that:

- users must review recipes and ingredient details before purchasing or cooking
- the app is helping organize plans, not replacing common-sense allergy or dietary verification
- exclusions are respected, but the user should still double-check ingredient details from original recipe sources

Do not make this feel scary or legalistic, but do include subtle trust and review cues where appropriate.

### 3. Cuisine preferences need to be much richer

Cuisine preferences should be broad and expressive, not a tiny set of filters.

Include many examples such as:

- Italian
- Mexican
- Mediterranean
- Indian
- Thai
- Vietnamese
- Korean
- Japanese
- Chinese
- American comfort
- Southern
- Cajun
- Middle Eastern
- Turkish
- Greek
- French-inspired
- Caribbean
- Latin American
- BBQ / grilled
- quick skillet meals
- sheet pan meals
- slow cooker style
- fresh / light
- cozy / hearty

Also include a premium feature where users can describe cuisine preferences in natural language, for example:

- "more fresh Mediterranean lunches with quick cleanup"
- "kid-friendly dinners with mild spice"
- "cheap comforting meals that still feel healthy"

This premium capability should feel like a meaningful product upgrade, not a random AI textbox.

### 4. Pantry logic must be much clearer

The previous pantry staple concept was too vague.

Do not show a pantry toggle that appears to do nothing.

Instead, design a clear pantry flow where users can specify what they already have.

The UI should make it obvious that:

- the user told the app they already have certain ingredients
- those items are treated differently in the plan
- grocery list items the user already owns are clearly marked
- pantry-aware planning is more intelligent and is a premium feature

This can include:

- staple pantry items
- common fridge items
- ingredients already on hand
- ingredient quantity or approximate status if useful

### 5. Plan summary needs a rework

Avoid a vague "plan summary" block that just repeats onboarding values.

Instead, make the summary feel like a planning brief with meaningful information, such as:

- duration
- total meals
- servings covered
- meal types included
- estimated grocery total
- estimated cost per serving
- number of ingredients reused across multiple meals
- pantry items already accounted for

### 6. Prototype needs much more interaction and fake data

The prototype needs to feel far richer than a light concept.

Please generate:

- significantly more fake data on cards and detail screens
- more populated discovery screens
- more visible states
- more dense recipe set detail content
- richer grocery list modules
- more examples of curated set alternatives

Target roughly `5x the information density and example content` compared to a shallow concept.

I need to be able to feel the flow, not just see placeholders.

### 7. Account screen should be simplified

Do not ask for unnecessary profile data like full name.

Do not emphasize avatars or profile icons.

Account should focus on:

- subscription
- saved presets
- active plan
- plan history
- support / policy

### 8. The core loop should be more explicit

The UI should strongly reflect this loop:

1. User defines a planning need, like X weeks, X portions, X meals
2. App shows many curated recipe sets for that planning need
3. User compares and chooses a set
4. User reviews meals, recommended order, and grocery logic
5. User sees the grocery list to buy
6. User cooks meals by opening the original recipe source URL
7. User marks progress as meals are completed
8. User completes the set or ends it early
9. User starts a new set for the next planning cycle

Design around this loop.

## Product scope

The app is `Android first`, but the UI should still feel portable to a polished React Native cross-platform app later.

ZeroShelf should feel premium, calm, and intentional. It should not feel like:

- a generic AI assistant
- a social app
- a recipe blog
- a wellness tracker
- a cute grocery game

## Design direction

Create a visual direction that feels like:

- `premium grocery intelligence`
- `editorial pantry planning`
- `structured meal systems`

### Aesthetic goals

- warm neutrals or soft paper-like backgrounds
- deep ink typography
- herb or olive green as the main utility accent
- terracotta, saffron, or tomato as a secondary accent
- subtle labeling or packaging-inspired UI details
- tactile but not cluttered
- premium and practical

### Avoid

- purple-on-white AI app styling
- generic round-card startup UI
- cartoon food icon overload
- empty hero screens with no real data
- fake "AI magic" chat bubbles

## Information architecture

Design the app around these product areas:

1. Welcome / sign-in
2. Onboarding / preset creation
3. Recipe set discovery
4. Recipe set detail
5. Grocery list
6. Pantry priority
7. Active plan progress
8. Account / presets / billing

## Primary user flow

Design the main flow like this:

1. User signs in or creates an account
2. User defines household servings and plan scope
3. User sets diet, cuisine, budget, and meal preferences
4. User optionally adds pantry inventory
5. User saves this as a reusable preset
6. User sees multiple curated recipe sets tailored to that request
7. User opens a set to inspect details
8. User reviews recommended order and grocery logic
9. User views the grocery list, including which items are already owned
10. User activates the set
11. User opens recipes from source links when ready to cook
12. User marks meals complete over time
13. User completes or ends the set early
14. User generates a new set for the next cycle

## Critical product truths the design must make obvious

The interface must make these things unmistakable:

- this app plans `sets`, not isolated meals
- the user is choosing a plan for a specific number of meals and servings
- the meals in a set were intentionally grouped
- ingredient reuse is one of the main reasons the set exists
- grocery planning is the core product
- some ingredients are already owned and should be visually treated differently
- premium unlocks more intelligent personalization, not just cosmetic extras

## Screens to generate

Please generate a coherent mobile app concept and interactive flow with these screens.

Each screen should include realistic example content, not empty placeholders.

### 1. Welcome / sign-in

Requirements:

- clear value proposition
- Google sign-in
- email sign-in / create account
- no profile-photo framing
- premium but grounded first impression

### 2. Onboarding: planning scope

This should define the plan need clearly.

Include:

- how many weeks
- how many meals
- lunch / dinner selection
- how many servings or household coverage
- a more modern treatment than "adult male / adult female / child"
- progress indicator

### 3. Onboarding: food preferences

Include:

- dietary exclusions
- cuisine preferences with many options
- budget preference
- prep-time preference if useful
- clear trust note that users should review ingredient details

### 4. Onboarding: pantry and already-owned ingredients

This must be more explicit than a single toggle.

Include:

- pantry staples section
- already-have ingredients section
- a way to indicate that some items should not be added to the grocery list
- premium positioning for deeper pantry-aware planning

### 5. Onboarding: save preset

Include:

- preset name
- useful summary of the request
- CTA to generate recipe sets

### 6. Discovery / curated recipe sets

This is one of the most important screens.

Requirements:

- multiple recipe sets shown at once
- richly populated cards
- the user should be able to understand why each set is different
- use labels such as cheaper, faster, cozier, more adventurous, family-friendly, lighter, etc.
- each card should show:
  - title
  - number of meals
  - servings covered
  - total estimated cost
  - estimated cost per serving
  - cuisine mix
  - a trust signal around waste reduction or ingredient reuse

This should not feel like a TikTok clone. It can be card-based, carousel-based, or another curated system, but it should feel premium and browsable.

### 7. Recipe set detail

This is the trust-building screen and should be very rich.

Include:

- title
- short summary
- planning brief instead of a weak generic summary
- why this set works
- recommended meal order
- grouped meal runs, for example "these 3 meals early in the week"
- ingredient reuse explanation
- total grocery estimate
- cost per meal
- pantry items already accounted for
- clear CTA to grocery list

### 8. Individual meal / recipe source detail

Since ZeroShelf is not hosting recipes as the main product, show how this works.

Include:

- recipe title
- short internal summary
- ingredients used from the set
- where it fits in the set order
- source link CTA
- clear handoff to original source like website, TikTok, or other URL

### 9. Grocery list

This is the product core.

Requirements:

- package-level items
- grouped layout that is easy to scan
- items marked as:
  - already owned
  - pantry staple
  - reused across multiple meals
  - perishable / use early
- meals that depend on each grocery item should be visible
- should feel much better than a normal checklist

### 10. Active plan / progress tracking

Show how the set lives after activation.

Include:

- completed vs upcoming meals
- current grocery progress or shopping status
- ability to mark meals done
- ability to end the set early
- visual sense of where the user is inside the full plan

### 11. Pantry Priority (premium)

Show this as a serious premium feature.

Include:

- existing ingredients input
- pantry-aware planning explanation
- natural language cuisine preference input for premium users
- premium lock or upgrade flow if needed

### 12. Paywall

Requirements:

- elegant and persuasive, not spammy
- frame premium in terms of smarter planning, pantry-aware sets, and reduced wasted groceries
- monthly, 3-month, and yearly pricing
- premium feature comparison

### 13. Account / presets / billing

Keep this simple.

Include:

- saved presets
- active plan summary
- plan history
- subscription status
- support / policy links

Do not emphasize user profile identity fields or avatars.

## States to include

Please include meaningful states where relevant:

- loading generated recipe sets
- no matching sets
- premium locked state
- active set in progress
- completed set state
- ended early state
- grocery item already owned state
- diet exclusion trust / review note state

## Interaction and prototype depth

Make this prototype feel much more interactive than a surface-level concept.

I want:

- multiple populated examples
- deeper drill-down between screens
- believable fake grocery and meal data
- richer set detail layouts
- enough variation to understand the actual product loop

Do not optimize for minimalism at the expense of understanding.

## Content guidance

Use realistic fake content for:

- recipe set titles
- meal names
- cuisine mixes
- grocery items
- pricing
- serving coverage
- preset names
- pantry items

The content should feel like a real product, not lorem ipsum.

## Output expectations

Generate a polished, premium-feeling mobile product concept that includes:

- a strong visual system
- a clear and believable user flow
- rich set discovery
- strong grocery list UX
- clear pantry-aware behavior
- explicit active-plan loop
- enough fake data to judge the product properly

Do not give me a generic food app. Make this feel like a product built around recipe sets, grocery precision, ingredient reuse, and reduced waste across a full meal plan.

