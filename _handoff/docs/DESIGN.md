---
name: Quiet Luxury Athletic Science
colors:
  surface: '#111319'
  surface-dim: '#111319'
  surface-bright: '#37393f'
  surface-container-lowest: '#0c0e13'
  surface-container-low: '#191c21'
  surface-container: '#1d2025'
  surface-container-high: '#282a30'
  surface-container-highest: '#32353b'
  on-surface: '#e1e2ea'
  on-surface-variant: '#cfc5ba'
  inverse-surface: '#e1e2ea'
  inverse-on-surface: '#2e3036'
  outline: '#988f85'
  outline-variant: '#4c463d'
  surface-tint: '#d6c4ab'
  primary: '#e4d0b7'
  on-primary: '#3a2f1d'
  primary-container: '#c7b59d'
  on-primary-container: '#534634'
  inverse-primary: '#6a5c48'
  secondary: '#aeceb6'
  on-secondary: '#1a3625'
  secondary-container: '#304d3a'
  on-secondary-container: '#9dbda5'
  tertiary: '#f5cab6'
  on-tertiary: '#442a1d'
  tertiary-container: '#d7af9c'
  on-tertiary-container: '#5f4233'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#f3e0c6'
  primary-fixed-dim: '#d6c4ab'
  on-primary-fixed: '#241a0a'
  on-primary-fixed-variant: '#514532'
  secondary-fixed: '#c9ebd1'
  secondary-fixed-dim: '#aeceb6'
  on-secondary-fixed: '#042111'
  on-secondary-fixed-variant: '#304d3a'
  tertiary-fixed: '#ffdbcb'
  tertiary-fixed-dim: '#e7beaa'
  on-tertiary-fixed: '#2c160a'
  on-tertiary-fixed-variant: '#5d4031'
  background: '#111319'
  on-background: '#e1e2ea'
  surface-variant: '#32353b'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 3.5rem
    fontWeight: '300'
    lineHeight: 4rem
    letterSpacing: -0.03em
  display-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 2.25rem
    fontWeight: '300'
    lineHeight: 2.75rem
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 2rem
    fontWeight: '400'
    lineHeight: 2.5rem
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.5rem
    fontWeight: '400'
    lineHeight: 2rem
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.25rem
    fontWeight: '500'
    lineHeight: 1.75rem
    letterSpacing: -0.01em
  metric-display:
    fontFamily: Inter
    fontSize: 2.5rem
    fontWeight: '300'
    lineHeight: 2.75rem
    letterSpacing: -0.03em
  metric-display-mobile:
    fontFamily: Inter
    fontSize: 1.875rem
    fontWeight: '300'
    lineHeight: 2.25rem
    letterSpacing: -0.02em
  body-lg:
    fontFamily: Inter
    fontSize: 1rem
    fontWeight: '400'
    lineHeight: 1.6rem
    letterSpacing: '0'
  body-md:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.45rem
    letterSpacing: '0'
  label-md:
    fontFamily: Inter
    fontSize: 0.75rem
    fontWeight: '500'
    lineHeight: 1rem
    letterSpacing: 0.06em
  label-sm:
    fontFamily: Inter
    fontSize: 0.6875rem
    fontWeight: '500'
    lineHeight: 0.875rem
    letterSpacing: 0.08em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 1rem
  margin: 3rem
  margin-mobile: 1.25rem
  space-xs: 0.375rem
  space-sm: 0.75rem
  space-md: 1.25rem
  space-lg: 2rem
  space-xl: 3.5rem
---

## Brand & Style

This design system defines an elite digital sanctum for endurance athletes who view preparation as an exacting craft. It eschews the chaotic neon readouts, gamified trophies, and aggressive synthetic aesthetics typical of commercial fitness applications. Instead, it embodies quiet luxury, sports science rigor, and serene precision.

The emotional tone balances restorative calm with resolute discipline. The interface treats athletic data not as high-stimulus telemetry, but as an editorial monograph of physical capability. Information is organized with expansive negative space, deliberate typographic contrast, and restrained chromatic signaling that invites contemplative analysis rather than cognitive overload.

## Colors

The palette operates strictly within deep oceanic night tones, earthen pigments, and soft brushed metallics. Neon markers and electric accents are completely barred from the system.

- **Foundational Surfaces:** Backgrounds descend into deepest Onyx (`#06080D`), shifting smoothly into Midnight Blue tiers (`#0B111E`, `#0E1626`, `#131D31`) to establish planar depth without cast shadows.
- **Champagne (`#C7B59D` / `#B39F84`):** The primary luxury focal signifier. Reserved strictly for tier-one key performance metrics, refined primary actions, active navigational states, and key trend anchors.
- **Moss Green (`#5A7863` / `#4E6855`):** Subdued physiological equilibrium. Denotes physiological readiness, optimal cardiovascular recovery, and completed targets without jarring optical noise.
- **Umber (`#785848` / `#5C4336`):** Earth-bound discipline marker. Represents bike-to-run transitions, muscular load duration, and mechanical grind phases.
- **Burgundy (`#6A2432` / `#541D27`):** Deep wine accent for threshold overreach, peak cardiac output, or physiological fatigue boundaries. Conveys intensity without anxiety.
- **Neutral Boundaries & Typography:** Text uses desaturated pale tones ranging from 94% white down to 38% muted slate. Structural dividing lines are restricted to translucent champagne or white overlays at 8% to 12% opacity.

## Typography

The typographic hierarchy is grounded in geometric balance and clinical legibility. Large metrics rely on generous kerning and thin stroke weights rather than heavy bolding to project confidence.

- **Tabular Figures:** All temporal values, pacing splits, heart-rate zones, and power numbers must strictly use OpenType tabular figure variants (`font-variant-numeric: tabular-nums`) to prevent horizontal layout shift during dynamic state updates.
- **Case Discipline:** Micro-labels and domain categories (e.g., SWIM, BIKE, RUN, RECOVERY) are set in uppercase via `label-sm` or `label-md` with expansive tracking (`0.06em` to `0.08em`) to preserve legibility at low contrast.
- **Editorial Contrast:** Display metrics adopt lighter font weights (`300`) as scale increases, reversing the standard bolding paradigm of typical sports telemetry.

## Layout & Spacing

The interface employs a fixed maximum content shell (1320px) resting on an expansive Onyx viewport, transitioning to a fluid layout on compact screens.

- **Layout Structure:**
  - **Desktop (1024px+):** 12-column layout with 24px (`1.5rem`) gutters and a minimum 48px (`3rem`) outer margin. Analytical cards utilize expansive internal padding (`space-lg`) to preserve isolation between disparate physiological streams.
  - **Tablet (768px - 1023px):** 8-column layout with 20px gutters and 32px margins. Secondary discipline panels collapse into structured two-column grids.
  - **Mobile (<768px):** 4-column layout with 16px (`1rem`) gutters and 20px (`1.25rem`) margins. Multi-metric summaries fold into vertically stacked monolithic cards.
- **Rhythm Philosophy:** Whitespace acts as a luxury design element. Vertical sections must be separated by `space-xl` (56px), avoiding claustrophobic widget stacking. Grouped parameters are coupled using `space-xs` (6px) and `space-sm` (12px).

## Elevation & Depth

This system intentionally rejects cast drop shadows, elevated blurs, and skeuomorphic bevels. Depth is achieved purely through precise chromatic layering and hairline boundaries:

- **Surface Tiers:**
  - **Level 0 (Canvas):** Pure Onyx (`#06080D`), serving as the infinite base.
  - **Level 1 (Sub-Base):** Deep Midnight (`#0B111E`), applied to persistent navigational sidebars, headers, and dashboard wells.
  - **Level 2 (Containers & Cards):** Midnight Slate (`#0E1626`), the standard surface for data widgets, telemetry charts, and discipline views.
  - **Level 3 (Interactive Floating Panels):** Elevated Navy (`#131D31`), used for dropdown trays, date filters, and transient modal dialogs.
- **Hairline Framing:** Every container surface is delineated by a crisp 1px border using `rgba(199, 181, 157, 0.09)` (Champagne outline) or `rgba(255, 255, 255, 0.07)`. No heavy or solid high-contrast borders are allowed.
- **Glass Accents:** When modals or persistent bottom bars overlay primary performance data, they must utilize subtle backdrop filtering (`backdrop-filter: blur(16px)`) mixed with a 75% alpha fill of `#0B111E`.

## Shapes

The form language is disciplined, architectural, and restrained.

- **Primary Cards & Panels:** Bound to a constant 8px to 12px radius, avoiding aggressive roundness to maintain a technical, instruments-grade aesthetic.
- **Interactive Controls:** Buttons, inputs, and tab containers share identical 8px inner radii for strict mechanical harmony.
- **Badges & Micro-tags:** May feature a softly rounded 4px contour or full capsule styling when representing discrete categorical flags (e.g., discipline markers). Large circular surfaces are restricted solely to radial biometric progress rings.

## Components

### Buttons & Interactive Triggers
- **Primary Action:** Solid Champagne (`#C7B59D`) background with dark Onyx text (`#06080D`), set in `label-md` uppercase. On hover, subtly lightens to `#D6C7B2` without expansion or shadow spread.
- **Secondary / Ghost:** Transparent base enclosed by a 1px border of `rgba(199, 181, 157, 0.25)` and Champagne typography. Hover triggers a subtle background shift to `rgba(199, 181, 157, 0.05)`.
- **Tertiary / Utility:** Flat transparent trigger with muted text (`#7F8A9E`), shifting to white on hover.

### Performance Cards & Data Blocks
- Encased in Level 2 Midnight Slate (`#0E1626`) with a 1px border at 8% opacity.
- Header zones contain an uppercase `label-sm` title paired with an ultra-thin Champagne or Moss indicator dot (4px).
- Internal content maintains clean separation with no harsh horizontal divider rules—negative space serves as the primary separator.

### Form Inputs & Selectors
- Background tone mirrors Level 1 Midnight Blue (`#0B111E`) with a 1px border of `rgba(255, 255, 255, 0.1)`.
- Input text rendered in high-contrast neutral (`#EDECE8`) with subtle Champagne focus rings (`1px solid #C7B59D`, zero shadow offset).
- Numeric input fields strictly leverage tabular numeric styling.

### Discipline Chips & Status Indicators
- **Swim / Bike / Run Tags:** Minimalist inline tokens. A 6px solid square indicator precedes the uppercase discipline name (`label-sm`).
- **Zone Chips:**
  - *Recovery / Aerobic:* Moss Green accent (`#5A7863`).
  - *Tempo / Threshold:* Umber accent (`#785848`).
  - *Anaerobic / Peak:* Burgundy accent (`#6A2432`).
- Chip containers use a tinted background fill at 12% opacity with matching 20% border outlines, preventing saturated visual blocks.

### Biometric Graphs & Telemetry Lines
- Line series are kept ultra-refined at a 1.5px stroke width.
- Area fills beneath curves use gentle vertical gradients dissolving into pure transparency at the bottom edge.
- Grid lines adopt faint horizontal rules at 4% white opacity; vertical grid lines are completely suppressed.