---
name: "Amore"
description: "Dual-persona calm editorial workspace for Sophie and Lawrence."
colors:
  sophie-dark-desk: "#0E0C0F"
  sophie-dark-rail: "#121014"
  sophie-dark-surface: "#171419"
  sophie-dark-surface-hover: "#1F1A22"
  sophie-dark-ink: "#FAF5F7"
  sophie-dark-secondary: "#B8ACB2"
  sophie-dark-muted: "#7E7278"
  sophie-dark-accent: "#F497B6"
  sophie-dark-on-accent: "#120E14"
  sophie-light-desk: "#fdf5f7"
  sophie-light-rail: "#faf0f3"
  sophie-light-surface: "#ffffff"
  sophie-light-ink: "#311b24"
  sophie-light-secondary: "#5e404d"
  sophie-light-muted: "#886574"
  sophie-light-accent: "#c85a7c"
  sophie-light-on-accent: "#ffffff"
  lawrence-dark-desk: "#0A0F16"
  lawrence-dark-rail: "#0E1520"
  lawrence-dark-surface: "#131C2A"
  lawrence-dark-surface-hover: "#1A2638"
  lawrence-dark-ink: "#FFFFFF"
  lawrence-dark-secondary: "#C5D6EA"
  lawrence-dark-muted: "#7F97B4"
  lawrence-dark-accent: "#8AC4FF"
  lawrence-dark-on-accent: "#0A1320"
  lawrence-light-desk: "#F4F8FD"
  lawrence-light-rail: "#EBF3FC"
  lawrence-light-surface: "#FFFFFF"
  lawrence-light-ink: "#10243C"
  lawrence-light-secondary: "#355273"
  lawrence-light-muted: "#6482A3"
  lawrence-light-accent: "#3B82C4"
  lawrence-light-on-accent: "#FFFFFF"
  semantic-ok-bg-light: "#e7f6ec"
  semantic-ok-ink-light: "#1e7e34"
  semantic-ok-bg-dark: "#183225"
  semantic-ok-ink-dark: "#7ed7a8"
  semantic-ok-bg-lawrence-dark: "#122E27"
  semantic-ok-ink-lawrence-dark: "#7EE0C0"
  semantic-warn-bg-light: "#fff4e0"
  semantic-warn-ink-light: "#9a5b00"
  semantic-warn-bg-dark: "#362816"
  semantic-warn-ink-dark: "#f3c46b"
  semantic-warn-bg-lawrence-dark: "#332713"
  semantic-warn-ink-lawrence-dark: "#F5C975"
  semantic-danger-bg-light: "#ffebe9"
  semantic-danger-ink-light: "#9f1239"
  semantic-danger-bg-dark: "#3a1d24"
  semantic-danger-ink-dark: "#ffa3b5"
  semantic-danger-bg-lawrence-dark: "#351D26"
  semantic-danger-ink-lawrence-dark: "#FFA8BA"
  semantic-info-bg-light: "#eef6fa"
  semantic-info-ink-light: "#3d6f8a"
  semantic-info-bg-dark: "#1b2a33"
  semantic-info-ink-dark: "#7ab3d0"
typography:
  display:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Inter', Helvetica, Arial, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Inter', Helvetica, Arial, sans-serif"
    fontSize: "0.90625rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Inter', Helvetica, Arial, sans-serif"
    fontSize: "0.84375rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Inter', Helvetica, Arial, sans-serif"
    fontSize: "0.78125rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0em"
  button:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Inter', Helvetica, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0em"
  mono:
    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Consolas, monospace"
    fontSize: "0.71875rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  sm: "6px"
  md: "8px"
  card: "10px"
  lg: "12px"
  xl: "16px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "18px"
  xl: "28px"
components:
  button-primary:
    backgroundColor: "{colors.sophie-light-accent}"
    textColor: "{colors.sophie-light-on-accent}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-primary-dark:
    backgroundColor: "{colors.sophie-dark-accent}"
    textColor: "{colors.sophie-dark-on-accent}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-primary-lawrence:
    backgroundColor: "{colors.lawrence-light-accent}"
    textColor: "{colors.lawrence-light-on-accent}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-primary-lawrence-dark:
    backgroundColor: "{colors.lawrence-dark-accent}"
    textColor: "{colors.lawrence-dark-on-accent}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  card-surface:
    backgroundColor: "{colors.sophie-light-surface}"
    textColor: "{colors.sophie-light-ink}"
    rounded: "{rounded.card}"
    padding: "16px 18px"
  card-surface-dark:
    backgroundColor: "{colors.sophie-dark-surface}"
    textColor: "{colors.sophie-dark-ink}"
    rounded: "{rounded.card}"
    padding: "16px 18px"
  thinking-pill:
    backgroundColor: "{colors.sophie-light-surface}"
    textColor: "{colors.sophie-light-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "5px 10px"
  trace-card:
    backgroundColor: "{colors.sophie-light-surface}"
    textColor: "{colors.sophie-light-ink}"
    rounded: "{rounded.md}"
    padding: "6px 9px"
---

# Design System: Amore

## Overview

**Creative North Star: "The Shared Desk"**

Amore is a quiet personal workspace shared by Sophie and Lawrence. Every screen favors calm density, clear hierarchy, and fast daily execution over decorative chrome. A single set of CSS custom properties shifts the entire desk between Sophie (pastel rose) and Lawrence (pastel blue-white), across both light and dark rooms.

No glass clutter, no gradient headlines, and no decorative card halos appear in the interface. Tonal surfaces and hairline borders carry structure while accent hues remain reserved for active states, primary actions, and profile identity. AffectUI telemetry components inherit the exact same `--aui-*` token bridge so voice traces and AI Lab readouts feel native to the desk.

Key characteristics of the system are listed below.

- Dual-persona theming anchored on `data-profile` (`sophie` for storage `'shared'`, `lawrence` for storage `'private'`).
- Native system sans-serif paired with JetBrains Mono strictly for timestamps, code, JSON traces, and tabular metrics.
- Flat layered surfaces with subtle 1px hairlines on cards and soft offset shadows reserved for floating panels.
- Restrained GPU-only motion using `cubic-bezier(0.23, 1, 0.32, 1)` with full `prefers-reduced-motion` support.

## Colors

The palette splits into two persona tracks that share one neutral contrast architecture, with tuned semantic status overrides for Lawrence dark mode.

### Sophie Primary (Shared)

- **Sophie Dark Desk** (`#0E0C0F`) forms the base canvas for dark mode.
- **Sophie Dark Rail** (`#121014`) grounds the left navigation sidebar.
- **Sophie Dark Surface** (`#171419`) fills cards, inputs, and dialogs.
- **Sophie Dark Surface Hover** (`#1F1A22`) marks interactive row hover on desktop pointers.
- **Sophie Dark Ink** (`#FAF5F7`) sets primary headings and body copy.
- **Sophie Dark Secondary** (`#B8ACB2`) sets supporting labels and descriptions.
- **Sophie Dark Muted** (`#7E7278`) sets placeholders and faint metadata.
- **Sophie Dark Accent** (`#F497B6`) highlights primary actions and active navigation.
- **Sophie Dark On-Accent** (`#120E14`) maintains high contrast on pastel rose fills.
- **Sophie Light Desk** (`#fdf5f7`) forms the warm light canvas.
- **Sophie Light Surface** (`#ffffff`) lifts cards cleanly above the blush desk.
- **Sophie Light Ink** (`#311b24`) sets high-contrast primary text.
- **Sophie Light Accent** (`#c85a7c`) drives rose action fills with `#ffffff` on-accent ink (4.03:1 measured ratio, pre-existing token).

### Lawrence Primary (Private)

- **Lawrence Dark Desk** (`#0A0F16`) forms the deep navy canvas.
- **Lawrence Dark Rail** (`#0E1520`) separates the navigation rail from the desk.
- **Lawrence Dark Surface** (`#131C2A`) fills cards and control surfaces.
- **Lawrence Dark Surface Hover** (`#1A2638`) marks desktop pointer hover states.
- **Lawrence Dark Ink** (`#FFFFFF`) delivers maximum legibility against deep navy.
- **Lawrence Dark Secondary** (`#C5D6EA`) keeps supporting copy tinted blue-white.
- **Lawrence Dark Muted** (`#7F97B4`) sets subtle metadata and placeholders.
- **Lawrence Dark Accent** (`#8AC4FF`) marks active controls and primary buttons.
- **Lawrence Dark On-Accent** (`#0A1320`) keeps text crisp on sky-blue fills.
- **Lawrence Light Desk** (`#F4F8FD`) creates an airy cool desk.
- **Lawrence Light Surface** (`#FFFFFF`) holds cards and panels.
- **Lawrence Light Ink** (`#10243C`) anchors primary copy in deep slate-navy.
- **Lawrence Light Accent** (`#3B82C4`) drives primary buttons with `#FFFFFF` on-accent ink.

### Semantic & AffectUI Bridge

- **Success** pairs `#1e7e34` on `#e7f6ec` in light mode, `#7ed7a8` on `#183225` in Sophie dark mode, and `#7EE0C0` on `#122E27` in Lawrence dark mode.
- **Warning** pairs `#9a5b00` on `#fff4e0` in light mode, `#f3c46b` on `#362816` in Sophie dark mode, and `#F5C975` on `#332713` in Lawrence dark mode.
- **Danger** pairs `#9f1239` on `#ffebe9` in light mode, `#ffa3b5` on `#3a1d24` in Sophie dark mode, and `#FFA8BA` on `#351D26` in Lawrence dark mode.
- **Info** pairs `#3d6f8a` on `#eef6fa` in light mode and `#7ab3d0` on `#1b2a33` in dark mode.

**The Single Token Source Rule.** Every UI component and every AffectUI `--aui-*` variable reads from `src/shared/styles/tokens.css`. Never hardcode profile hex values inside feature stylesheets.

**The Tinted Secondary Rule.** Secondary and muted text hues derive from the active profile base ink rather than neutral gray.

## Typography

**Display, Body, and Label Font.** Native system sans-serif stack (`-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Inter', Helvetica, Arial, sans-serif`) keeps load time instant and rendering razor sharp across desktop and mobile operating systems.

**Monospace Font.** `'JetBrains Mono', ui-monospace, SFMono-Regular, Consolas, monospace` renders tool names, JSON payloads, durations, and keyboard shortcuts.

### Hierarchy

- **Display** (700 weight, `1.25rem`, line-height `1.25`, tracking `-0.02em`) anchors top page titles inside `.home-hero`.
- **Title** (700 weight, `0.90625rem`, line-height `1.3`, tracking `-0.01em`) labels card headers and panel sections.
- **Body** (400 weight, `0.84375rem`, line-height `1.5`, tracking `0em`) serves messages, form entries, and training examples.
- **Label** (600 weight, `0.78125rem`, line-height `1.3`, tracking `0em`) drives buttons, form labels, and compact pills.
- **Mono** (500 weight, `0.71875rem`, line-height `1.4`, tracking `0em`) renders trace identifiers, JSON blocks, and elapsed timings.

**The Tabular Numerals Rule.** Clocks, durations, counts, and telemetry cells always set `font-variant-numeric: tabular-nums` so numbers never shift horizontally during live updates.

## Layout

Desktop layouts use a two-column shell with a `248px` left rail (`72px` when collapsed) beside a scrolling main stage. Content pages center inside a `960px` max-width column with `24px 28px 48px` padding and `18px` section gaps.

AI Lab splits into a `270px` model sidebar and a fluid detail panel (`minmax(0, 1fr)`) with an `18px` gap. Below `960px`, the rail switches to a fixed five-tab bottom navigation bar, pages use `20px 16px 36px` padding, and multi-column grids collapse cleanly to one column.

## Elevation & Depth

Cards at rest remain flat and rely on tonal contrast between `--bg-desk` and `--bg-surface` plus a `1px` `--border-light` hairline. Shadows appear only on floating layers such as the voice panel, command palette, popovers, and FAB.

### Shadow Vocabulary

- **Low (`--shadow-sm`)** uses `0 1px 2px` tint at rest for status pills and subtle raised chips.
- **Medium (`--shadow-md`)** uses `0 4px 16px` light or `0 6px 20px` dark for the floating voice pill and modals.
- **Float (`--shadow-float`)** uses `0 12px 28px` light or `0 12px 32px` dark for overlays, voice drawer, and command palette.

**The Offset Shadow Rule.** Zero-offset colored glow rings are forbidden on cards and pills. Depth uses soft vertical offsets paired with hairline borders.

## Shapes

Corner geometry follows a nested concentric ramp anchored in `tokens.css`.

- Small controls, tags, JSON blocks, and keyboard badges use `6px` (`--radius-sm`).
- Buttons, inputs, list items, and execution trace cards use `8px` (`--radius-md`).
- Workspace cards use `10px`.
- Dialogs and panels use `12px` (`--radius-lg`) or `16px` (`--radius-xl`).
- Status chips, thinking pills, tabs, and the voice launcher use `999px` pill geometry.

## Components

### Buttons

Buttons feel direct, compact, and tactile with a subtle press scale (`0.97`). Primary buttons use `--rose-accent` with `--rose-ink-on-accent` text, `8px 14px` padding, and `8px` radius. Secondary buttons use `--bg-tint` with `--ink-primary`. Danger actions use `--danger-bg` with `--danger-ink`. Hover styles only activate inside `@media (hover: hover) and (pointer: fine)`.

### Cards

Workspace cards sit flat on `--bg-surface` with a `1px solid var(--border-light)` border, `10px` radius, and `16px 18px` padding. Inner examples and trace rows step back down onto `--bg-desk` to avoid noisy elevation stacks.

### Inputs

Inputs, selects, and textareas use `--bg-desk` fill, `1px solid var(--border-medium)` border, `8px` radius, and `9px 12px` padding. Focus rings stay visible via `--aui-focus` at strong contrast against the desk.

### Navigation

Desktop navigation lives inside `.hub-rail` with a shared sliding active pill (`--rose-soft` fill and `--rose-border` hairline). Mobile navigation uses a fixed bottom bar with five compact icon-plus-label slots and safe-area padding.

### ThinkingLoader (AffectUI)

A compact capsule pill (`variant="pill"`) or inline status label (`variant="plain"`) that pairs an 8-ray animated SVG spinner with rotating phase labels. When finished, the spinner swaps to a crisp check mark and shows `Đã xử lý · <duration>`. Under `prefers-reduced-motion: reduce`, ray spinning and vertical phase sliding stop completely.

### ToolCallCard (AffectUI)

A single collapsible trace row representing a real step such as `voice.transcribe`, `model.infer`, `model.playground`, `amore.create_task`, or `amore.create_event`. The header button exposes `aria-expanded`, status icon, monospace tool name, one-line summary, tabular duration, and chevron. Expanding reveals formatted JSON input and output panels (or error banner) with a one-click copy action.

### ModelContextStrip (AffectUI)

A compact telemetry bar rendered above the AI Lab workspace grid. It displays the active model name alongside four clickable tabular metric cells (`Chỉ dẫn`, `Tri thức`, `Ví dụ dạy`, and `Mẫu giọng`) that route directly to the relevant tab.

### VoiceOrb

A floating pill FAB anchored bottom-right opens a `368px` voice panel with model selector, TTS toggle, live 7-bar audio waveform during recording, `ThinkingLoader` phase indicator, collapsible `ToolCallCard` execution traces, and inline task or event tweak controls.

## Do's and Don'ts

### Do

- **Do** route every color, surface, border, and semantic state through `tokens.css` variables or `--aui-*` bridges.
- **Do** verify text contrast at or above `4.5:1` across Sophie light, Sophie dark, Lawrence light, and Lawrence dark.
- **Do** gate hover rules inside `@media (hover: hover) and (pointer: fine)` so touch devices never stick in hover state.
- **Do** honor `prefers-reduced-motion: reduce` on all spinners, phase slides, waveforms, and transitions.
- **Do** apply `font-variant-numeric: tabular-nums` to all timers, counts, and trace durations.
- **Do** keep animations GPU-only (`transform` and `opacity`) with `cubic-bezier(0.23, 1, 0.32, 1)`.

### Don't

- **Don't** hardcode hex colors in component stylesheets when a semantic token or `--aui-*` variable exists.
- **Don't** add zero-offset glow shadows or decorative glass blur layers on static cards.
- **Don't** use Unicode glyphs or emojis as UI icons; use Lucide icons or single-stroke inline SVGs.
- **Don't** add eyebrow kickers above section headings or fake section numbering.
- **Don't** leak `MediaStream` tracks on unmount; always stop active recording streams during cleanup.
- **Don't** introduce serif fonts anywhere in the workspace shell.
