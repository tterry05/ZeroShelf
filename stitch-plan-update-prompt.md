# Stitch Prompt: Export Final UI State Back Into Planning Format

I have iterated on the ZeroShelf UI with you and now I want a structured design handoff that I can give to another planning/implementation agent.

Use the `current final state of this conversation` as the source of truth. Do not give options, brainstorms, or alternates. Document only the final chosen design and flow.

## Output rules

- Return only Markdown.
- Be concrete, not vague.
- If something is unresolved, put it under `Open Questions`.
- If something changed from the original direction, call it out explicitly.
- Do not write implementation code.
- Do not write promotional copy outside the requested format.

## Required output format

Use these exact sections and headings:

# ZeroShelf Final UI Handoff

## 1. Product UX Summary

Write 1 to 2 short paragraphs summarizing the final user experience and what makes the product distinct.

## 2. Final Design Direction

Document the final aesthetic direction:

- visual style
- tone
- color direction
- typography direction
- overall feel
- what makes it memorable

## 3. Navigation Model

Describe the final navigation structure and how users move through the product.

Include:

- root navigation pattern
- main sections
- modal usage
- entry points into premium features

## 4. Primary User Flow

List the final end-to-end flow in numbered order from sign-in through plan activation and grocery usage.

## 5. Screen Inventory

Provide a table with these columns:

| Screen | Purpose | Primary CTA | Key Data Shown | Premium Gate? |

Include every finalized screen in the design.

## 6. Per-Screen Details

For each screen, create a subsection with this exact structure:

### [Screen Name]
- Purpose:
- Main content blocks:
- Primary actions:
- Secondary actions:
- Important states:
- Premium gating:
- Notes for implementation:

Include screens such as:

- sign-in / welcome
- onboarding steps
- preset save
- home / set discovery
- set detail
- grocery list
- pantry priority
- paywall
- account / presets / billing

Add any additional screens that exist in the final design.

## 7. Core Components And Reusable Patterns

List the reusable UI patterns that define the app.

Examples:

- recipe set card
- cost pill
- ingredient reuse badge
- grocery item row
- preset summary module
- premium lock module

For each component, state what it does and where it appears.

## 8. Interaction And Motion Notes

Describe the final interaction model:

- transitions
- carousels
- swiping
- scroll behavior
- expand/collapse behavior
- loading states
- premium lock interactions

## 9. Copy And Labeling Decisions

Document important final copy choices, especially if they affect product positioning.

Include:

- the main value proposition language
- any trust-language around grocery waste
- how premium is framed
- any labels that replaced earlier wording

## 10. Confirmed Product Decisions Reflected In The UI

List the product decisions that are now effectively locked because the UI depends on them.

Examples:

- free tier behavior
- premium feature entry points
- whether pantry staples are modeled
- whether recipe instructions are hosted or linked out
- whether the app emphasizes cost, speed, or variety on the home screen

## 11. Changes From The Original Brief

Make a flat bullet list of specific changes from the original concept or earlier plan.

Each bullet should start with one of:

- `Changed:`
- `Added:`
- `Removed:`
- `Deferred:`

## 12. Backend / Data Model Implications

List any UI decisions that imply backend or data model changes.

Examples:

- new fields needed on recipe sets
- new preset properties
- new premium gating rules
- new grocery item metadata
- new analytics events

## 13. Open Questions

List only the items still unresolved in the final design.

If there are none, write:

`None.`

## 14. Planner Update Summary

End with a short section written for the next planning agent.

Include:

- what is now visually locked
- what should be updated in the implementation plan
- what should remain unchanged from the existing architecture unless necessary

## Important reminder

Anchor everything to the final UI state from this conversation. This is a handoff document, not a brainstorm.

