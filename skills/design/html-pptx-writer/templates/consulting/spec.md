# Consulting Template Spec — Consulting Report Style

White background + navy primary + thick left nav bar + action titles. McKinsey-style restraint; best for consulting reports, strategy analysis, due diligence, and research presentations.

## 1. Design Principles

- **Left nav bar motif** — a 0.18in solid navy bar on the left of every page, like the spine of a bound report
- **Action Title** — every page title states a conclusion, not a topic ("Q4 compute cost down 31%" instead of "Cost Analysis"), with double rule lines beneath (navy 1pt + light gray 0.5pt)
- **Single accent color** — navy 1F3864 governs structure, accent blue 2E74B5 governs data, green/red only for positive/negative; no other colors
- **Square-corner discipline** — all cards square-cornered (rectRadius 0); hierarchy is marked with a 0.05in left color bar, not rounded corners

## 2. Color System

| Role | Hex | Usage |
|---|---|---|
| **Navy** | `#1F3864` | Nav bar, titles, table headers (primary) |
| **Deep navy** | `#152747` | Cover/closing page background |
| **Accent blue** | `#2E74B5` | Data, numbering, the sole graphic emphasis |
| **Light blue fill** | `#DEEBF7` | Highlight bars, takeaway boxes |
| **Steady green** | `#548235` | Positive markers |
| **Steady red** | `#B02418` | Negative markers |
| **Body text** | `#1A1A1A` | Near-black |
| **Secondary** | `#444444` | Supporting text |
| **Muted** | `#767676` | Footnotes |
| **Panel** | `#F4F6F9` | Card light gray-blue background |
| **Zebra** | `#F7F9FB` | Table zebra stripes |
| **Dividers** | `#C9CDD4` / `#E3E6EB` | Heavy/light separators |

**Panel scheme keys** (PANEL_SCHEMES): `navy (EDF1F7)` / `blue (DEEBF7)` / `green (EAF1E5)` / `red (F9ECEA)` / `gray (F4F6F9)`, each paired with a same-family bar.

**Chart palette**: `1F3864 / 2E74B5 / 5B87B5 / 8FA3C4 / 548235 / B02418 / A68B5B` (mostly a navy monochrome gradient — restrained consulting charts).

## 3. Fonts & Sizes

| Level | Font | Size | Notes |
|---|---|---|---|
| Cover title | Microsoft YaHei | 40pt | Bold white |
| Section big number | Microsoft YaHei | 96pt | Bold navy |
| Page title | Microsoft YaHei | 22pt | Bold navy (action title) |
| Card title | Microsoft YaHei | 16pt | Bold navy |
| Body | Microsoft YaHei | 14pt | Near-black |
| Footnote | Microsoft YaHei | 11pt | Muted gray |

English fallback `Inter` / `Arial`.

## 4. Layouts

### 4.1 Cover (cover)
- Deep navy full background + 0.5in solid navy bar on the left + kicker label (light blue, wide letter spacing)
- Title 40pt white; subtitle 18pt light blue-gray; heavy accent blue line 2pt × 4in at the bottom

### 4.2 Section divider (section)
- Light gray-blue background + left nav bar + big navy number 96pt + heavy accent blue line 3pt × 1.6in

### 4.3 Content pages
- White background + left nav bar + kicker (optional) + action title + double rule lines + wordmark top-right + page number bottom-right
- Tables: navy header with white text + zebra stripes F7F9FB + short blue bar left of the first column + heavy navy rule at the bottom (three-line table finish)
- Comparison page: circular accent blue "vs" badge, center aligned to gap center 6.39 × content-area vertical center 3.7

### 4.4 Closing (closing)
- Deep navy background + left navy bar + Thank You 66pt white centered + heavy accent blue line

### 4.5 Image pages (image_text / full_image)
- `image_text`: 50/50 split of the content area — image on `side` (default right), text/bullets on the other half; caption under the image; cover/contain fit; no text → full-width image. Coordinates: image box x0.72 (side left) / x6.865 (default right), y1.35 (+0.2 with kicker), w5.745, h = 5.05 − caption reserve (0.34) − conclusion reserve (0.55); standard content header (nav bar + action title + page number) still applies
- `full_image`: full-bleed image page: image 0,0,13.33,7.5 at cover/contain (contain letterboxes on deep navy 1F3864); optional white overlay title/caption/Source on a bottom scrim (html gradient / stacked translucent bands, y3.15 / y5.4); no header, footer, or page number on this page

### 4.6 Diagram page (diagram)
- Declarative topology (`nodes` + `edges`) → deterministic solver, no hand-positioned shapes. Three layouts: `layers` (nodes grouped into horizontal tinted lane bands — EDF1F7 / DEEBF7 / EAF1E5, the PANEL_SCHEMES navy/blue/green panel backgrounds; square-cornered rects per the corner discipline), `pipeline` (labeled horizontal main flow with an optional bypass row above; bypass edges dashed by default), `flow` (longest-path levels left→right; decision diamonds route exits above/below, other skip edges elbow around the stack)
- Node kinds: `default` (white fill + navy 1F3864 border) / `store` (cylinder, DEEBF7 fill + 2E74B5 border) / `external` (dashed 767676 outline, no fill) / `decision` (diamond, DEEBF7 + 2E74B5); edges 767676 at 1.25pt, solid or dashed, italic labels
- Standard content header (nav bar + action title + kicker + page number) still applies; solver box x0.72, y1.35 (y1.55 with kicker) down to contentYBottom 6.4

### 4.7 Poster page (poster)
- Engine chrome only: header band over the top 16% of the canvas (navy 1F3864) with h1 title in white + optional subtitle + right-aligned meta in accent blue 2E74B5; 0.06in accent blue 2E74B5 divider strip under the band; footer strip over the bottom 5% (F4F6F9, muted text). No content header, no page number
- Content = up to 6 regions positioned as canvas fractions (x/y/w/h × 13.33 × 7.5), clamped into the free area between band and footer. Region blocks: `kpi` (≤4 panel cards) / `bullets` (≤6) / `text` (≤240 chars) / `callout` (accent tint + left accent bar) / `pipeline` (≤4 nodes via the pipeline solver) / `image` (fit + caption)

## 5. Charts

- Native addChart: bar (barGapWidthPct 80, relatively slim) / line (**not smoothed**, for data rigor) / pie / doughnut (holeSize 50)
- Series colors follow the navy monochrome gradient; multiple series stay within the same family

## 6. Don'ts

- No clashing multicolor palettes (beyond navy + accent blue, only positive/negative green/red)
- No rounded containers, shadows, or gradient fills
- No emoji icons (Unicode geometric symbols ✓ ★ ◆ ● ▲ ■ ✚ ⊕ ⊙ ※ ◇ §)
- No smoothed lines (consulting-style data lines must be angular)
- No text overflow, no screenshot images in place of charts

## 7. Samples

- `examples/sample-content.json`: 20-page "template spec showcase" — cover/agenda/2 sections (design principles / color system)/15 content pages (covering charts/KPI/two-column/comparison/timeline/team/quote and all other layouts)/closing page.
- `examples/sample-content-gallery.json` (**page style gallery**): 25-page "all layouts × charts × icons × components" quick-reference deck. Covers 9 content layouts (two-column/three-column/data/charts (bar/line/pie-doughnut)/KPI/timeline/team/comparison/quote) + the 8-key square-corner icon grid + 4-step flow + the 5-key panel swatch. Action Title discipline: titles state conclusions, not topics. The gallery includes image_text and full_image pages using assets/sample-photo.png (resolved relative to the examples JSON), plus diagram (layers/pipeline/flow) and poster pages.

## 8. Onboarding a Real Brand

- Replace the wordmark in `drawBrandMark` / `drawBrandMarkDark` (currently the demo placeholder MERIDIAN)
- Navy can be swapped for the brand's primary color (keep the steady deep-blue feel)
