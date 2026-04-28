---
name: Inventory Logistics
colors:
  surface: '#fcf9f8'
  surface-dim: '#dcd9d9'
  surface-bright: '#fcf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f3f2'
  surface-container: '#f0eded'
  surface-container-high: '#eae7e7'
  surface-container-highest: '#e4e2e1'
  on-surface: '#1b1c1c'
  on-surface-variant: '#42493a'
  inverse-surface: '#303030'
  inverse-on-surface: '#f3f0f0'
  outline: '#727a68'
  outline-variant: '#c2c9b5'
  surface-tint: '#396a00'
  primary: '#305a00'
  on-primary: '#ffffff'
  primary-container: '#417505'
  on-primary-container: '#bcfa82'
  inverse-primary: '#9cd764'
  secondary: '#835500'
  on-secondary: '#ffffff'
  secondary-container: '#feae2c'
  on-secondary-container: '#6b4500'
  tertiary: '#a50013'
  on-tertiary: '#ffffff'
  tertiary-container: '#d2051c'
  on-tertiary-container: '#ffe2df'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#b7f47d'
  primary-fixed-dim: '#9cd764'
  on-primary-fixed: '#0d2000'
  on-primary-fixed-variant: '#2a5000'
  secondary-fixed: '#ffddb4'
  secondary-fixed-dim: '#ffb955'
  on-secondary-fixed: '#291800'
  on-secondary-fixed-variant: '#633f00'
  tertiary-fixed: '#ffdad6'
  tertiary-fixed-dim: '#ffb3ac'
  on-tertiary-fixed: '#410003'
  on-tertiary-fixed-variant: '#93000f'
  background: '#fcf9f8'
  on-background: '#1b1c1c'
  surface-variant: '#e4e2e1'
typography:
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.3'
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
    letterSpacing: '0'
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.4'
    letterSpacing: '0'
  data-mono:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '500'
    lineHeight: '1'
    letterSpacing: 0.05em
  label-caps:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '700'
    lineHeight: '1'
    letterSpacing: 0.1em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  unit: 4px
  gutter: 16px
  margin: 24px
  container-max: 1200px
---

## Brand & Style

The design system is rooted in the utilitarian precision of industrial food logistics and the sophisticated wayfinding of premium global supermarkets. It departs from the emotional, cluttered "home cooking" aesthetic in favor of a rational, inventory-first mental model. The brand personality is authoritative, calm, and hyper-organized, treating the home kitchen as a high-efficiency node in the supply chain.

The visual style is **Corporate / Modern** with a technical edge. It leverages a rigorous modular grid, high-contrast data visualization, and a "low-friction" interface that prioritizes scanability. It avoids soft organic shapes and decorative illustrations, opting instead for structural elements like scan lines, aisle-marker cues, and crisp borders that evoke a sense of professional-grade management.

## Colors

This design system utilizes a palette derived from mineral surfaces and industrial signage. The foundation is built on "Stone" neutrals (#F2F2F2 and #E8E8E8) which provide a calm, low-glare canvas for high-density information. 

Typography is strictly grounded in deep charcoal and navy tones to ensure maximum legibility against the stone backgrounds. Accents are used with extreme restraint, reserved for functional signaling: 
- **Produce Green:** Signals freshness, availability, and successful confirmation.
- **Citrus:** Used for cautionary data points, upcoming expirations, or "low stock" warnings.
- **Muted Red-Orange:** Reserved for critical inventory gaps or expired items.

## Typography

The typographic system prioritizes functional hierarchy. **Inter** serves as the primary workhorse for UI and body copy, chosen for its exceptional legibility and neutral character. It should be typeset with tight tracking for headlines to mimic architectural wayfinding.

For data points—such as weight, expiration dates, and aisle numbers—**Space Grotesk** (or a similar technical sans) is used to provide a "machined" feel that distinguishes data from descriptive text. Labels and "Aisle Markers" utilize uppercase styling with generous letter spacing to evoke the feel of premium grocery shelf-edge labeling.

## Layout & Spacing

This design system employs a **Fixed Grid** model on desktop and a robust fluid grid on mobile, built on a strict 4px baseline. The spacing rhythm is modular, using multiples of 8px to define structural containers and 4px for internal element padding.

Layouts should be composed of "Aisle Strips"—horizontal bands that categorize information—and "Inventory Tiles"—uniform cards that represent individual products. Alignment is always crisp and left-justified to facilitate rapid vertical scanning. Negative space is used strategically to separate categories, similar to the spacing between distinct supermarket departments.

## Elevation & Depth

To maintain the "Modern Grocery" aesthetic, this design system avoids soft ambient shadows. Instead, it utilizes **Bold Borders and Tonal Layers** to communicate depth. 

Surface hierarchy is achieved by stacking elements:
- **Level 0 (Floor):** Stone #E8E8E8.
- **Level 1 (Shelving):** White (#FFFFFF) containers with a 1px solid border (#D1D1D1).
- **Level 2 (Interaction):** Slight inset shadows or 2px borders are used to indicate "active" or "pressed" states.

Physicality is reinforced through "crisp data strips"—thin, high-contrast horizontal lines—rather than blurred elevation. This keeps the UI feeling like a precise technical tool rather than a generic mobile app.

## Shapes

The shape language is "Soft-Technical." Elements use a consistent **0.25rem (4px)** corner radius. This is enough to prevent the UI from feeling aggressive (Brutalist) while maintaining the structural integrity of a grid-based system. 

Buttons and badges should use the same 4px radius, creating a "compact block" feel. Avoid pill shapes or large radii, as they introduce organic curves that conflict with the "logistics" narrative. The only exception is for circular status pips or specific produce-sticker green icons.

## Components

### Buttons & Inputs
Buttons are rectangular with 4px corners. The "Primary Action" button uses the Produce Green background with white text. Secondary buttons use a Graphite border with no fill. Input fields are styled as "Data Entries"—bottom-aligned borders or full enclosures with Stone #F2F2F2 fills, using Space Grotesk for the user-entered values.

### Inventory Tiles
The central component of the design system. These are modular cards containing:
- **Scan Line:** A subtle 1px horizontal line separating the product name from the inventory data.
- **Data Strip:** A dedicated area at the bottom for weight, quantity, and "Days Remaining."
- **Aisle Marker:** A small, high-contrast badge in the top right corner indicating the grocery aisle (e.g., "A3" or "COLD").

### Badges & Labels
Badges are compact and utilize "Label Caps" typography. Use Citrus backgrounds for "Low Stock" and Produce Green for "In Stock."

### Lists & Wayfinding
Lists should mimic a digital receipt or a warehouse manifest. Use alternating row colors (Zebra striping) with Stone #F2F2F2 to maintain horizontal tracking across dense data columns.