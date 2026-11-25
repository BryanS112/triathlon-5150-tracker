---
name: Obsidian Telemetry
colors:
  surface: '#0f131c'
  surface-dim: '#0f131c'
  surface-bright: '#353943'
  surface-container-lowest: '#0a0e17'
  surface-container-low: '#181b25'
  surface-container: '#1c1f29'
  surface-container-high: '#262a34'
  surface-container-highest: '#31353f'
  on-surface: '#dfe2ef'
  on-surface-variant: '#bbcabf'
  inverse-surface: '#dfe2ef'
  inverse-on-surface: '#2c303a'
  outline: '#86948a'
  outline-variant: '#3c4a42'
  surface-tint: '#4edea3'
  primary: '#4edea3'
  on-primary: '#003824'
  primary-container: '#10b981'
  on-primary-container: '#00422b'
  inverse-primary: '#006c49'
  secondary: '#4cd7f6'
  on-secondary: '#003640'
  secondary-container: '#03b5d3'
  on-secondary-container: '#00424e'
  tertiary: '#ffb95f'
  on-tertiary: '#472a00'
  tertiary-container: '#e29100'
  on-tertiary-container: '#523200'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#6ffbbe'
  primary-fixed-dim: '#4edea3'
  on-primary-fixed: '#002113'
  on-primary-fixed-variant: '#005236'
  secondary-fixed: '#acedff'
  secondary-fixed-dim: '#4cd7f6'
  on-secondary-fixed: '#001f26'
  on-secondary-fixed-variant: '#004e5c'
  tertiary-fixed: '#ffddb8'
  tertiary-fixed-dim: '#ffb95f'
  on-tertiary-fixed: '#2a1700'
  on-tertiary-fixed-variant: '#653e00'
  background: '#0f131c'
  on-background: '#dfe2ef'
  surface-variant: '#31353f'
typography:
  display-hero:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
    letterSpacing: -0.03em
  display-hero-mobile:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '800'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
    letterSpacing: '0'
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: '0'
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: '0'
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
    letterSpacing: 0.01em
  telemetry-value-lg:
    fontFamily: JetBrains Mono
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.04em
  telemetry-value-md:
    fontFamily: JetBrains Mono
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.02em
  telemetry-unit:
    fontFamily: JetBrains Mono
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.08em
  label-caps:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: '600'
    lineHeight: 12px
    letterSpacing: 0.12em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1.25rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-desktop: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

This design system is engineered for elite multisport endurance athletes, coaches, and sports data analysts. The experience delivers surgical precision, biomechanical telemetry, and cognitive clarity under physical exhaustion. The visual aesthetic fuses high-contrast cockpit instrumentation with refined technical minimalism: deep obsidian substrates, ambient phosphor luminescence, and razor-sharp typographic hierarchy.

Interactions evoke military-grade avionics and Formula 1 trackside engineering rigs. Every pixel communicates functional utility, physiological state, and progress toward the Olympic-distance standard (1.5 km swim, 40 km bike, 10 km run). Data surfaces prioritize immediate split-second legibility, subtle glassmorphic spatial depth, and discipline-specific color routing to reduce cognitive load during high-intensity training review.

## Colors

The palette operates strictly within an ultra-dark obsidian spectrum, establishing deep perceived contrast and prolonging battery longevity on OLED trackside devices.

### Base Substrates & Neutrals
- **Canvas Base (`#090D16`):** The foundational absolute void background.
- **Surface Layer 1 (`#0D1322`):** Primary card bodies, telemetry panels, and persistent shell sidebars.
- **Surface Layer 2 (`#131B2E`):** Secondary nested modules, interactive metric cells, and table headers.
- **Surface Layer 3 (`#1A243B`):** Active hover states, modals, floating action bars, and segmented tab active pills.
- **Border Subtle (`rgba(255, 255, 255, 0.08)`): Universal hairline border for glass panels and dividers.
- **Border Focus (`rgba(16, 185, 129, 0.4)`):** Phosphor telemetry focus state.

### Functional Core Accent
- **Primary Electric Emerald (`#10B981` / Hover `#34D399` / Deep `#059669`):** Represents optimal bio-readiness, active system execution, completed targets, and positive power thresholds.

### Discipline Specific Chromatics
- **Swim / Aquatic Vector (`#06B6D4` / Highlight `#22D3EE` / Dim `#0891B2`):** 1.5 km open-water telemetry, stroke rate (SPM), and pace per 100m.
- **Cycle / Velocity Vector (`#F59E0B` / Highlight `#FBBF24` / Dim `#D97706`):** 40 km cycling splits, FTP wattage curves, cadence (RPM), and normalized power.
- **Run / Ground Vector (`#F97316` / Highlight `#FB923C` / Dim `#EA580C`):** 10 km running tempo, heart rate zones, cadence, and vertical oscillation.
- **Strength & Biomechanics (`#8B5CF6` / Highlight `#A78BFA`):** Gym conditioning, cross-training load, and structural endurance tracking.
- **Rest & Adaptation (`#14B8A6`):** HRV status, sleep architecture, recovery scores, and physiological readiness.

## Typography

The typographic architecture balances technical clarity with analytical precision.

1. **System Interface (`Inter`):** Drives conversational headings, structural labels, athlete identity details, coaching notes, and narrative feedback. Inter provides neutral, unyielding structure without visual distortion across dense desktop viewports.
2. **Telemetry Engine (`JetBrains Mono`):** Drives all performance metrics, watts, elapsed times, TSS (Training Stress Score), split differentials, cadence, and heart rates. Tabular figures prevent layout jumping during continuous live streaming and split updates.
3. **Metric Pairings:** Pair `telemetry-value-lg` with `telemetry-unit` styled as an uppercase subscript or inline metadata block to immediately contextualize numerical readings without ambiguity.

## Layout & Spacing

The layout is built on an asymmetric 12-column desktop grid with a persistent left flight-deck navigation rail (width: 72px collapsed / 240px expanded).

### Breakpoints & Reflow Rules
- **Desktop (>= 1280px):** 12-column fluid grid. Gutter: 24px (`gutter-desktop`). Outer canvas margin: 32px (`margin-desktop`). The primary workspace divides into:
  - Telemetry Bar & Session Progress (Top).
  - Main Biomechanics Grid (8 columns).
  - Live Splits & Cartagena 5150 Target Tracker (4 columns).
- **Tablet (768px - 1279px):** 8-column layout. Gutter: 20px (`gutter`). Outer margin: 24px. Athlete split feed drops below the primary telemetry plots into collapsible drawer layers.
- **Mobile (< 768px):** 4-column layout. Gutter: 16px. Outer margin: 16px (`margin`). Nav rail converts to a bottom glassmorphic command deck. Metrics condense into 2x2 modular matrix tiles.

## Elevation & Depth

Spatial layering relies on translucent glass composites, hairline micro-borders, and targeted phosphor halos rather than physical drop shadows.

- **Level 0 (Canvas Base):** Solid deep navy `#090D16`. Zero elevation.
- **Level 1 (Card Matrix & Panels):** Glass surface composed of `rgba(19, 27, 46, 0.75)` with `backdrop-filter: blur(16px)` and a crisp hairline boundary `1px solid rgba(255, 255, 255, 0.08)`.
- **Level 2 (Active Modules & Overlays):** Elevated paneling `rgba(26, 36, 59, 0.85)` with ambient shadow: `0 8px 32px -4px rgba(0, 0, 0, 0.6)`.
- **Phosphor Accent Halo:** Interactive critical elements (active discipline toggles, readiness peak badges, PR split alerts) project a focused colored glow: `0 0 16px -2px rgba(16, 185, 129, 0.35)` for primary readiness, shifting dynamically to cyan, amber, or orange corresponding to the specific discipline filter.

## Shapes

The design system embraces a technical, calibrated structural geometry. All perimeter bounds feature soft, disciplined corners (`0.25rem` / 4px base radius) to convey rugged instrumentation and digital cockpit hardware.

- **Micro Badges & Data Inputs:** Standard radius `0.25rem` (4px).
- **Telemetry Cards & Data Containers:** `rounded-lg` (`0.5rem` / 8px).
- **Modal Viewports & High-Level Shells:** `rounded-xl` (`0.75rem` / 12px).
- **Status Indicators, Readiness Nodes, and Circular Split Gauges:** Exact circular geometry (`rounded-full` / 9999px) strictly reserved for radial progress rings, biometric batteries, and icon containers.

## Components

### Buttons & Telemetry Triggers
- **Primary Execution Button:** High-energy Emerald (`#10B981`) solid fill, text `#090D16` (`font-weight: 700`), `0.25rem` radius. On hover, background shifts to `#34D399` with an emerald glow (`0 0 20px rgba(16, 185, 129, 0.4)`).
- **Secondary / Discipline Action Buttons:** Obsidian surface (`#131B2E`) with a 1px border matching the respective discipline accent (`#06B6D4`, `#F59E0B`, `#F97316`). Text is white with trailing mono split readouts.
- **Ghost Action:** Background transparent, border `1px solid rgba(255, 255, 255, 0.12)`, text `#94A3B8`.

### Discipline Filter Chips
- Compact pills displaying discipline icon and current volume counter.
- **Dormant State:** Background `rgba(19, 27, 46, 0.6)`, border `1px solid rgba(255, 255, 255, 0.08)`, text `#94A3B8`.
- **Selected State:** Border color matches discipline (e.g., `#06B6D4` for Swim), background `rgba(6, 182, 212, 0.12)`, text `#FFFFFF` with discipline glow halo.

### Telemetry & Split Cards
- Composed of Level 1 glass panels (`rgba(19, 27, 46, 0.75)`).
- Top row houses the `label-caps` metric category in tracking uppercase with a micro dot indicator.
- Center features `telemetry-value-lg` in JetBrains Mono alongside `telemetry-unit`.
- Footer incorporates micro sparkline charts with gradient area fills fading down to 0% opacity.

### Biometric Battery & Circular Progress Gauges
- Circular SVG rings with `stroke-width: 6px`, base track `rgba(255, 255, 255, 0.06)`, and active progress path rendered in gradient `#10B981` to `#34D399` with round line-caps.
- Central numerical payload shows score out of 100 with tabular layout.

### Input Fields
- Dark cockpit recessed input: Background `#0D1322`, border `1px solid rgba(255, 255, 255, 0.12)`.
- Typographic style: `body-md` for text entries, `JetBrains Mono` for split inputs and numerical pace inputs.
- Active focus state: Border `#10B981` with inner shadow and outer glow ring.

### Multisport Timeline / Transition Bars (T1 & T2)
- Segmented linear split bars visualising the 5150 Triathlon progression:
  1. Swim (1.5 km - Cyan)
  2. T1 (Transition 1 - Subdued Slate)
  3. Bike (40 km - Amber)
  4. T2 (Transition 2 - Subdued Slate)
  5. Run (10 km - Coral)
- Displays current elapsed split pacing alongside pacing deltas (`+00:14` vs target).