# Sal7lyy (صلحلي) — Brand Design Tokens

Extracted directly from `https://sal7lyy.net/static/css/main.a7a9bd7c.chunk.css`.

## Color Palette
- **Primary Brand Accent**: `#FEDD16` (Sal7lyy Marigold Yellow — hover `#E5C70E`, soft tint `rgba(254, 221, 22, 0.14)`)
- **Brand Ink / Primary Contrast**: `#000000` (on `#FEDD16` buttons & active states; contrast ratio 15.6:1 WCAG AAA)
- **Light Mode Canvas (60%)**: `#FFFFFF` / `#FAFAFA`
- **Light Mode Structural Surface (30%)**: `#F7F7F7` / `#F1F2F4` with `1px solid #E5E7EB` hairline borders
- **Dark Mode Canvas (60%)**: `#09090B` (Neutral Obsidian)
- **Dark Mode Structural Surface (30%)**: `#141417` / `#1C1C21` with `1px solid #27272A` hairline borders
- **Semantic Status Colors**:
  - Success / Completed / Verified: `#16A34A` (derived from official CTA green `#43D477` / `#1FB354` calibrated for WCAG AA text contrast)
  - Warning / Pending / Inspection: `#D97706`
  - Error / Cancelled / Disputed: `#DC2626`
  - Info / Scheduled / In Transit: `#2563EB`

## Typography
- **Arabic & Brand Display**: `Changa`, sans-serif (extracted directly from `sal7lyy.net` CSS)
- **Latin UI & Body**: `Plus Jakarta Sans`, sans-serif
- **Tabular IDs, Currency & Metrics**: `JetBrains Mono`, monospace (`font-variant-numeric: tabular-nums`)

## Layout, Radius & Motion
- **Radius Scale**: `rounded-xl` (12px) outer cards, `rounded-lg` (8px) nested items/buttons, `rounded-md` (6px) inputs
- **Elevation**: Maximum 1 subtle hairline border or single soft elevation level; no nested bordered cards
- **Scrollbar**: Custom theme-aware desktop scrollbar (`10px` width, `#FEDD16` hover accent thumb, `#F1F2F4` light track / `#18181B` dark track, Firefox `scrollbar-color` & `scrollbar-width: thin`)
