# Brand & UI Tokens

This document records the visual tokens currently used as a product reference. Treat source-derived values as design guidance and verify them against the current application styles before changing the theme.

## Brand palette

| Token | Value | Intended use |
|---|---|---|
| Brand yellow | `#FEDD16` | Primary brand accent and high-emphasis actions. |
| Brand ink | `#000000` | Text/icons on yellow surfaces and high-contrast controls. |
| Light canvas | `#FFFFFF`, `#FAFAFA` | Main light-mode background. |
| Light surface | `#F7F7F7`, `#F1F2F4` | Secondary panels and grouped content. |
| Light border | `#E5E7EB` | Subtle separators and component boundaries. |
| Dark canvas | `#09090B` | Main dark-mode background. |
| Dark surface | `#141417`, `#1C1C21` | Secondary dark-mode panels. |
| Dark border | `#27272A` | Dark-mode separators. |

## Semantic colors

| Meaning | Reference |
|---|---|
| Success / completed | `#16A34A` |
| Warning / pending | `#D97706` |
| Error / cancelled | `#DC2626` |
| Information / scheduled | `#2563EB` |

Check contrast for actual foreground/background combinations. Do not assume a palette token alone guarantees WCAG conformance.

## Typography

- Arabic display and UI: Changa, sans-serif.
- Latin UI/body: Plus Jakarta Sans, sans-serif.
- Tabular identifiers and metrics: JetBrains Mono, monospace.
- Enable tabular numerals for invoice numbers, IDs, and numeric metrics where alignment matters.

## Component language

- Outer cards: approximately 12px radius.
- Nested items/buttons: approximately 8px radius.
- Inputs: approximately 6px radius.
- Prefer a subtle border or a single restrained elevation level; avoid nested card-within-card decoration.
- Maintain clear focus states and keyboard navigation.
- Respect RTL/LTR direction at the component level; do not hardcode left/right spacing when logical properties are appropriate.
- Ensure status is communicated with text/icon as well as color.

## Source and maintenance

The initial palette and typography references were extracted from the official Sal7lyy website CSS. The application source remains authoritative for the actual implemented theme. When updating tokens, inspect the current global stylesheet and components, then update this file and relevant visual tests together.
