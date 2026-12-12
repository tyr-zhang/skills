# Dark-Tech Template Spec — Dark Tech Style

Deep blue-black background + cyan-purple neon band running throughout. Best for product launches, AI/tech solution proposals, and data-dashboard style reports.

## 1. Design Principles

- **Band motif** — a 0.06in dual-color band across the top of every page (cyan 22D3EE left half + purple 8B5CF6 right half), the only decoration in the deck
- **High contrast on dark** — deep blue-black background throughout (0B1220), near-white text (F8FAFC), neon colors used only for emphasis, never in large areas
- **Square geometric language** — icon containers, number blocks, timeline nodes, and comparison arrows are all squares/diamonds (rotate 45°), matching the hard-edged tech feel of the band
- **Panel layering** — cards use one step deeper panel colors (hue-tinted per scheme), never pale pastels

## 2. Color System

| Role | Hex | Usage |
|---|---|---|
| **Neon cyan** | `#22D3EE` | Band left half, large numbers, primary graphic color (primary) |
| **Neon purple** | `#8B5CF6` | Band right half, secondary graphic color (secondary) |
| **Bright blue** | `#3B82F6` | Graphic emphasis |
| **Fluorescent green** | `#34D399` | Positive markers / success conclusion bar |
| **Neon red** | `#F87171` | Warnings (negative only) |
| **Amber** | `#F59E0B` | Labels / pills |
| **Neon pink** | `#F472B6` | Extra chart color |
| **Body text** | `#F8FAFC` | Near-white primary text |
| **Secondary** | `#CBD5E1` | Supporting text |
| **Muted** | `#8CA0B8` | Footnotes, labels |
| **Main background** | `#0B1220` | Deep blue-black base throughout |
| **Panel** | `#141E30` | Card/icon-card background |
| **Alt panel** | `#1B2740` | Number blocks/zebra stripes |
| **Divider** | `#263650` | Table row separators, card edges |

**Dark panel scheme keys** (CARD_SCHEMES: hue-shifted dark base + neon bar):

| Key | Panel background | Neon bar |
|---|---|---|
| `cyan` | `#0F2733` | `#22D3EE` |
| `purple` | `#1D1735` | `#8B5CF6` |
| `blue` | `#122240` | `#3B82F6` |
| `green` | `#0F2B22` | `#34D399` |
| `red` | `#331818` | `#F87171` |
| `amber` | `#332710` | `#F59E0B` |
| `pink` | `#331428` | `#F472B6` |
| `slate` | `#141E30` | `#8CA0B8` |

**Chart palette** (CHART_COLORS): `22D3EE / 8B5CF6 / 3B82F6 / 34D399 / F59E0B / F87171 / F472B6` (color 1 is primary cyan; warning red is placed last).

## 3. Fonts & Sizes

| Level | Font | Size | Notes |
|---|---|---|---|
| Cover title | Microsoft YaHei | 42pt | Bold near-white |
| Section big number | Microsoft YaHei | 110pt | Bold neon cyan |
| Page title | Microsoft YaHei | 22pt | Bold near-white + cyan square prefix |
| Card title | Microsoft YaHei | 18pt | Bold |
| Body | Microsoft YaHei | 14pt | Near-white |
| Footnote/label | Microsoft YaHei | 11pt | Muted gray-blue |

English fallback `Inter` / `Arial`.

## 4. Layouts

### 4.1 Cover (cover)
- Dark base + top band + neon geometric decoration cluster at bottom-right (large purple diamond + small cyan diamond + cyan ring + blue square)
- Title 42pt white with a cyan highlight block on the left; subtitle 20pt secondary white

### 4.2 Section divider (section)
- Dark base + faint grid (121C2E thin lines) + band
- Big number 110pt neon cyan; title 32pt white; cyan-purple dual-color segment line

### 4.3 Content pages (content / two_column / three_column / data / chart / kpi / timeline / team / comparison / quote)
- Dark base + band + cyan-square-prefixed title + wordmark top-right + page number bottom-right + divider under the title
- Tables: dark panel header (1E2A44) with white text + zebra stripes (0F1828) + neon left color bar
- Comparison page: diamond (rotate 45°) neon cyan arrow, center aligned to gap center 6.65 × content-area vertical center 3.55

### 4.4 Closing (closing)
- Dark base + band + Thanks 72pt white centered + cyan→purple dual-color segment line + subtitle/contact info

### 4.5 Image pages (image_text / full_image)
- `image_text`: 50/50 split of the content area — image on `side` (default right), text/bullets on the other half; caption under the image; cover/contain fit; no text → full-width image. Coordinates: image box x0.5 (side left) / x6.865 (default right), y1.25, w5.965, h = 4.85 − caption reserve (0.34) − conclusion reserve (0.55); standard content header (band + cyan-square-prefixed title) still applies
- `full_image`: full-bleed image page: image 0,0,13.33,7.5 at cover/contain (contain letterboxes on deep blue-black 0B1220); optional white overlay title/caption/Source on a bottom scrim (html gradient / stacked translucent bands, y3.15 / y5.4); no header, footer, or page number on this page

### 4.6 Diagram page (diagram)
- Declarative topology (`nodes` + `edges`) → deterministic solver, no hand-positioned shapes. Page background is the panel tone 141E30 (not the 0B1220 base) so node outlines and lane bands read cleanly. Three layouts: `layers` (nodes grouped into horizontal tinted lane bands — 0F2733 / 122240 / 1D1735, the cyan/blue/purple panel scheme backgrounds), `pipeline` (labeled horizontal main flow with an optional bypass row above; bypass edges dashed by default), `flow` (longest-path levels left→right; decision diamonds route exits above/below, other skip edges elbow around the stack)
- Node kinds: `default` (panel fill 141E30 + neon cyan 22D3EE border) / `store` (cylinder, 0F2733 fill + 22D3EE border) / `external` (dashed 8CA0B8 outline, no fill) / `decision` (diamond, 1D1735 fill + 8B5CF6 border); edges 8CA0B8 at 1.25pt, solid or dashed, labels CBD5E1
- Standard content header (band + cyan-square-prefixed title + page number) still applies; solver box x0.5, y1.25 down to contentYBottom 6.1

### 4.7 Poster page (poster)
- Engine chrome only, on the same 141E30 page background: header band over the top 16% of the canvas (purple 1D1735) with h1 title in neon cyan 22D3EE + optional subtitle + right-aligned meta in neon purple 8B5CF6; 0.06in neon purple 8B5CF6 divider strip under the band; footer strip over the bottom 5% (141E30, secondary text). No content header, no page number
- Content = up to 6 regions positioned as canvas fractions (x/y/w/h × 13.33 × 7.5), clamped into the free area between band and footer. Region blocks: `kpi` (≤4 panel cards) / `bullets` (≤6) / `text` (≤240 chars) / `callout` (accent tint + left accent bar) / `pipeline` (≤4 nodes via the pipeline solver) / `image` (fit + caption)

## 5. Charts

- Native addChart: bar (incl. barDir) / line (circle dots, smoothed) / pie / doughnut (holeSize 55)
- Dark-background fit: axis labels use textSub/textMuted, gridlines 263650, legend text CBD5E1

## 6. Don'ts

- No pale pastel cards (a dark template uses dark panels)
- No large neon fills (neon is only for bars/strokes/numbers — avoid glare)
- No rounded containers (rectRadius all 0 — square geometric language)
- No emoji icons (Unicode geometric symbols ✓ ★ ◆ ● ▲ ■ ✚ ⊕ ⊙ ※ ◇ §)
- No text overflow, no screenshot images in place of charts

## 7. Samples

- `examples/sample-content.json`: 19-page "template spec showcase" — cover/agenda/2 sections (design language / color system)/15 content pages (covering charts/KPI/two-column/comparison/timeline/team/quote and all other layouts)/closing page.
- `examples/sample-content-gallery.json` (**page style gallery**): 25-page "all layouts × charts × icons × components" quick-reference deck. Covers 9 content layouts (two-column/three-column/data/charts (bar/line/pie-doughnut)/KPI/timeline/team/comparison/quote) + the 8-key square icon grid + 4-step flow + the dark panel 8-key swatch. The gallery includes image_text and full_image pages using assets/sample-photo.png (resolved relative to the examples JSON), plus diagram (layers/pipeline/flow) and poster pages.

## 8. Onboarding a Real Brand

- Replace the wordmark text and colors in `drawBrandMark` (currently the demo placeholder NEXA)
- The band's two colors can be swapped for brand primary/secondary colors (keep the left-right half structure)
