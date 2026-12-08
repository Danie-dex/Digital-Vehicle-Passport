---
name: "DVPS — Digital Vehicle Passport System"
description: "Enterprise automotive registry and blockchain-backed vehicle lifecycle verification design system."
---

## Overview

DVPS (Digital Vehicle Passport System) is an enterprise-grade digital vehicle registry, lifecycle tracking, evidence review, and blockchain integrity verification platform. The interface communicates institutional trust, technical rigor, and clarity—designed for automotive organizations, inspection centers, authorized service providers, reviewers, administrators, and vehicle owners.

The visual direction follows a **Corporate / Modern Enterprise SaaS** aesthetic: crisp white surfaces on a cool light-gray canvas, deep navy primary authority, restrained teal accents for verification and primary actions, clear semantic status badges, tabular numbers, and monospaced technical identifiers (VINs, transaction hashes, block numbers). It explicitly avoids cryptocurrency exchange aesthetics, neon glows, heavy gradients, glassmorphism, or decorative clutter.

## Colors

The palette pairs authoritative deep navy (`#10243A`) and dark slate (`#24364B`) with a professional teal (`#0D9488`) accent for verification and interactive focus. Light mode is used exclusively to maximize legibility for dense vehicle records, evidence review, and audit tables.

- **Primary (`#10243A`):** Deep navy blue for primary navigation, institutional headers, and high-authority actions.
- **Secondary (`#24364B`):** Dark slate for secondary structural elements and sub-navigation.
- **Accent (`#0D9488`):** Professional teal for verification highlights, active states, and key CTAs.
- **Surfaces:** Cool light-gray canvas (`#F5F7FA`) with crisp white cards (`#FFFFFF`) and subtle borders (`#E0E3E6`).
- **Semantic Statuses:** Strict meaning-only colors for lifecycle and blockchain verification states (`success`, `warning`, `danger`, `info`). Never use status colors decoratively.

```yaml
colors:
  primary: "#10243A"
  on-primary: "#FFFFFF"
  primary-soft: "#EAF1FF"
  on-primary-soft: "#10243A"
  secondary: "#24364B"
  on-secondary: "#FFFFFF"
  accent: "#0D9488"
  accent-dark: "#0F766E"
  on-accent: "#1D1D1D"
  accent-soft: "#E6F7F5"
  on-accent-soft: "#003732"
  background: "#F5F7FA"
  on-background: "#172B3A"
  surface: "#FFFFFF"
  on-surface: "#172B3A"
  surface-subtle: "#EFF1F4"
  on-surface-muted: "#5B697D"
  border: "#E0E3E6"
  border-strong: "#C4C7CA"
  success: "#12883E"
  success-soft: "#DCFCE7"
  on-success-soft: "#14532D"
  warning: "#B36205"
  warning-soft: "#FEF3C7"
  on-warning-soft: "#78350F"
  danger: "#DC2626"
  danger-soft: "#FEE2E2"
  on-danger-soft: "#7F1D1D"
  info: "#2563EB"
  info-soft: "#DBEAFE"
  on-info-soft: "#1E3A8A"
```

## Typography

**Inter** serves as both the headline and body typeface for crisp enterprise legibility, compact table scanning, and clear hierarchy. **Source Code Pro** is used for monospaced technical identifiers: 17-character VINs, transaction hashes, block numbers, and passport tokens. Numerical metrics, mileages, and dates use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 52px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
```

## Layout & Spacing

The authenticated application uses a fixed/collapsible left sidebar (`256px` on desktop) paired with a `64px` top bar and a fluid content workspace (`max-w-7xl` for main dashboards). Public pages use a full-width layout with a `1280px` centered content container. Spacing follows a strict `4px` / `8px` base grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

DVPS uses **Low-contrast outlines** (`1px solid #E0E3E6` borders) as the primary separation mechanism between white cards and the `#F5F7FA` canvas. Soft ambient shadows (`shadow-sm`) are reserved for dropdowns, modals, and interactive hover states. Heavy drop shadows, glassmorphism (`backdrop-blur`), and decorative gradients are prohibited.

## Shapes

Corner radii are crisp, structured, and technical—avoiding overly rounded or pill-like containers except for status badges and avatars.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, immediate, and understated. Interactive state changes (button hovers, tab switches, focus rings) resolve in `120ms`. Drawers and modals enter smoothly in `200ms`. Nothing loops or animates purely for decoration.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Authoritative, transparent, and plain-spoken. Communicate cryptographic integrity vs. factual accuracy clearly (e.g., *"Record hash matches anchored version"* rather than *"100% Verified Authentic"*).
- **Capitalisation:** Sentence case for headings, form labels, and table headers; Title Case for navigation items and primary buttons.
- **Terminology:** Always use *Digital Vehicle Passport*, *VIN*, *Lifecycle Event*, *Supporting Evidence*, *Blockchain Anchor*, and *Integrity Check*. Never use cryptocurrency jargon (*gas*, *wallet*, *mint*, *token price*).
- **Button labels:** Action-oriented verbs naming the outcome (*Verify Vehicle*, *Register Vehicle*, *Submit Event*, *Approve Record*, *Anchor to Blockchain*).
- **Numbers & dates:** ISO or clear `YYYY-MM-DD` / `Dec 08, 2026` dates, `tabular-nums` for mileages (`64,210 km`) and counts, uppercase 17-character VINs (`JTDBR32E720123456`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
