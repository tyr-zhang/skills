# Creative Marketing Template Spec

White background + bold four-color clash (coral / bright yellow / teal / deep purple) + geometric collage in the top-right corner. Suited for brand marketing, campaign planning, creative proposals, and social media retrospectives.

## 1. Design Principles

- **Corner collage motif** — every page gets a two-color triangle + three-color dot cluster in the top-right corner; light decoration that never fights the content
- **Four-color clash discipline** — only coral FF6B6B / bright yellow FFD93D / teal 4ECDC4 / deep purple 6C5CE7 as accents; bold but never chaotic
- **Large-radius language** — cards at rectRadius 0.15, capsule-shaped conclusion bars, circular icon containers; soft and friendly
- **Ink-black anchor** — body text and table headers use ink black 2D3436 to ground the four accents

## 2. Color System

| Role | Hex | Usage |
|---|---|---|
| **Coral** | `#FF6B6B` | Primary motif color (collage triangles / large numbers / pills) |
| **Bright Yellow** | `#FFD93D` | Second clash color (title blocks / header text) |
| **Teal** | `#4ECDC4` | Third clash color (dots / shapes) |
| **Deep Purple** | `#6C5CE7` | Fourth clash color (shape supplement) |
| **Ink Black** | `#2D3436` | Text, table headers, comparison badge |
| **Coral Soft** | `#FFE3E3` | Coral card background |
| **Yellow Soft** | `#FFF6D6` | Yellow card background |
| **Teal Soft** | `#DFF7F5` | Teal card background |
| **Purple Soft** | `#E8E4FB` | Purple card background |
| **Text Primary** | `#2D3436` | Body ink black |
| **Text Secondary** | `#5A6368` | Supporting text |
| **Text Muted** | `#9AA3A9` | Footnotes |
| **Divider** | `#ECEFF1` | Card borders, grid lines |

**Card scheme keys** (CARD_SCHEMES): `coral / yellow / teal / purple / ink` (ink is the ink-background, yellow-text contrast card).

**Chart palette**: `FF6B6B / FFD93D / 4ECDC4 / 6C5CE7 / F5B70A / 2BB3AA / 2D3436` (four clash colors + dark/light variants + ink black finish).

## 3. Fonts & Sizes

| Level | Font | Size | Notes |
|---|---|---|---|
| Cover title | Microsoft YaHei | 44pt | Bold ink black (on yellow block) |
| Section large number | Microsoft YaHei | 100pt | Bold coral |
| Page title | Microsoft YaHei | 24pt | Bold ink black + three-color dot prefix |
| Card title | Microsoft YaHei | 17pt | Bold |
| Body | Microsoft YaHei | 14pt | Ink black |
| Footnote | Microsoft YaHei | 11pt | Muted gray |

Latin fallback `Inter` / `Arial`.

## 4. Layouts

### 4.1 Cover
- White background with generous whitespace + large top-right collage (scale 1.4) + large teal circle and small purple circle at bottom-left
- Main title sits on a **large rounded yellow block** (44pt ink black); tagline sits in a coral-soft capsule pill

### 4.2 Section divider
- Off-white background + collage + bottom-left yellow ring with red dot decoration + coral large number at 100pt + three-color dot string

### 4.3 Content pages
- White background + small corner collage (scale 0.7) + three-color dot prefix title + ink title
- Tables: ink rounded header + **bright yellow header text** + rounded zebra stripes + rotating four-color dots at row start
- Comparison: ink circular VS badge (yellow text), center aligned to the gap center 6.675 x content-area vertical center 3.6
- Timeline: three colored segments (coral -> yellow -> teal) + colored nodes with white cores

### 4.4 Closing
- Ink black full background + large bright-yellow triangle at bottom-left + teal circle top-right + **Thanks! 72pt bright yellow** + four-color dot string

### 4.5 Image pages (image_text / full_image)
- `image_text`: 50/50 split of the content area — image on `side` (default right), text/bullets on the other half; caption under the image; cover/contain fit; no text → full-width image. Coordinates: image box x0.5 (side left) / x6.865 (default right), y1.4, w5.965, h = 4.8 − caption reserve (0.34) − conclusion reserve (0.55); standard content header (corner collage + dot-prefix title) still applies
- `full_image`: full-bleed image page: image 0,0,13.33,7.5 at cover/contain (contain letterboxes on coral FF6B6B — the primary, since meta has no background_dark); optional white overlay title/caption/Source on a bottom scrim (html gradient / stacked translucent bands, y3.15 / y5.4); no header, footer, or page number on this page

### 4.6 Diagram page (diagram)
- Declarative topology (`nodes` + `edges`) → deterministic solver, no hand-positioned shapes. Three layouts: `layers` (nodes grouped into horizontal tinted lane bands — FFE3E3 / FFF6D6 / DFF7F5, the coral/yellow/teal soft tints; large-radius 0.15 bands), `pipeline` (labeled horizontal main flow with an optional bypass row above; bypass edges dashed by default), `flow` (longest-path levels left→right; decision diamonds route exits above/below, other skip edges elbow around the stack)
- Node kinds: `default` (white fill + coral FF6B6B border) / `store` (cylinder, FFF6D6 fill + F5B70A border) / `external` (dashed 9AA3A9 outline, no fill) / `decision` (diamond, FFF6D6 + F5B70A); edges 9AA3A9 at 1.25pt, solid or dashed, italic labels
- Standard content header (corner collage + dot-prefix title + page number) still applies; solver box x0.5, y1.4 down to contentYBottom 6.2

### 4.7 Poster page (poster)
- Engine chrome only: header band over the top 16% of the canvas (coral FF6B6B) with h1 title in white + optional subtitle + right-aligned meta in bright yellow FFD93D; 0.06in bright yellow FFD93D divider strip under the band; footer strip over the bottom 5% (ECEFF1, muted text). No content header, no page number
- Content = up to 6 regions positioned as canvas fractions (x/y/w/h × 13.33 × 7.5), clamped into the free area between band and footer. Region blocks: `kpi` (≤4 panel cards) / `bullets` (≤6) / `text` (≤240 chars) / `callout` (accent tint + left accent bar) / `pipeline` (≤4 nodes via the pipeline solver) / `image` (fit + caption)

## 5. Charts

- Native addChart: bar (barGapWidthPct 50, chunkier) / line (3pt smooth + large round points) / pie / doughnut (holeSize 55)
- Series colors cycle through the four clash colors; marketing data can be bold with color

## 6. Prohibitions

- No colors beyond the four clash colors (grayscale excepted)
- No small corner radii (rectRadius >= 0.15; no small radii or square corners — unify on large radii)
- No large dark fills (ink black only on the closing page)
- No emoji icons (Unicode geometric symbols ✓ ★ ◆ ● ▲ ■ ✚ ⊕ ⊙ ※ ◇ §)
- No text overflow, no screenshot-based charts

## 7. Samples

- `examples/sample-content.json`: a 20-page "template spec showcase" — cover / agenda / 2 sections (design principles / color system) / 15 content pages (covering charts / KPI / two-column / comparison / timeline / team / quote and all other layouts) / closing page.
- `examples/sample-content-gallery.json` (**page-style gallery**): a 25-page "all layouts x charts x icons x components" quick-reference booklet. Covers 9 content layouts (two-column / three-column / data / charts (bar/line/pie-doughnut) / KPI / timeline / team / comparison / quote) + an eight-key circular icon grid + a 4-step flow + four clash colors + an ink-finish five-key palette. The gallery includes image_text and full_image pages using assets/sample-photo.png (resolved relative to the examples JSON), plus diagram (layers/pipeline/flow) and poster pages.

## 8. Wiring In a Real Brand

- Replace the wordmark in `drawBrandMark` (currently a demo placeholder, POP!)
- Swap the four clash colors per the brand VI (keep the 2 warm + 1 cool + 1 dark structure)
