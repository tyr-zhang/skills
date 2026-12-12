# Tencent Group PPT Template Spec

## 1. Design Principles

- **Professional and trustworthy + clean and modern**: internet-tech character with restrained whitespace
- **Geometric language**: color blocks and diagonal cuts as the only decorative motif; no gradient glows (except the approved master)
- **Dark-light sandwich**: cover / section divider / closing use deep blue full backgrounds; content pages use white / off-white
- **5-color system**: blue 0052D9 + cyan 66BCD7 + green A6CE58 + orange EE7E47 + gray D7D7D6; all other colors forbidden (yellow #FBAE40 is only a chart legend / small-label supplement, not part of the primary palette)

## 2. Color System

> Taken from the original file's `image26.png` "graphic color reference / text color reference" palette image.

| Role | Hex | Usage | Source |
|------|-----|------|------|
| Primary | #0052D9 | Primary blue: titles, backgrounds, emphasis | Graphic color 1 |
| Secondary | #1A1A1A | Primary text | — |
| Accent Cyan | #66BCD7 | Accent 1 | Graphic color 2 |
| Accent Green | #A6CE58 | Accent 2 | Graphic color 3 |
| Accent Orange | #EE7E47 | Accent 3 | Graphic color 4 |
| Accent Gray | #D7D7D6 | Neutral blocks | Graphic color 5 |
| Accent Yellow | #FBAE40 | Chart legend / small labels (supplement, not in the primary palette) | Layout decoration |
| Background Dark | #0052D9 | Dark background | Same as Primary |
| Background Light | #F5F5F5 | Light background | — |
| Text Primary | #1A1A1A | Primary text | — |
| Text Secondary | #53585F | Secondary text | Text color 2 |
| Text Tertiary | #97A4AD | Muted text | Text color 3 |
| Text on Dark | #FFFFFF | White text on dark | — |
| Divider | #D7D7D6 | Divider lines | Same as Accent Gray |

## 3. Fonts & Sizes

- Chinese: Microsoft YaHei (DengXian acceptable); prefer Bold for titles
- English: Arial / TencentSans W7
- Cover title: 48pt Bold white
- Section divider title: 30pt Bold primary blue
- Content page title: 22pt Bold primary blue
- Section large number: 72pt Bold white (on dark backgrounds)
- Body: 14pt Regular
- Notes / page numbers: 9pt Regular

## 4. Layout System

### 4.1 Cover
- Full-canvas deep blue 0052D9 background
- Multi-layer semi-transparent geometric blocks (large left rectangle + right diagonal-cut trapezoid + small block bottom-right)
- White Tencent logo at top-left (text "Tencent 腾讯")
- Main title 48pt white, offset toward the lower left
- Subtitle 20pt white (semi-transparent)
- Bottom 14pt semi-transparent white (date/author)

### 4.2 Agenda
- White background
- Top agenda title "目录" (22pt Bold primary blue)
- Numbered item list: blue square numbers 1/2/3 + gray text

### 4.3 Section divider
- White background + diagonal-cut deep blue block on the right
- Large number in a blue square on the left (72pt Bold white)
- Main title 30pt Bold primary blue
- Subtitle 16pt Regular gray
- Small bottom color bar (cyan/green/orange) as the section color code

### 4.4 Content pages (generic)
- White background
- Top-right diagonal-cut deep blue block (20% width)
- Top kicker (blue square number + small gray title)
- Large title 22pt Bold primary blue
- Supported slide types: cover / agenda / section / content / two_column / three_column / data / **chart** / kpi / timeline / team / comparison / quote / closing
  - **chart layout**: native PptxGenJS `addChart`, supporting `bar` (incl. `barDir: 'bar'|'col'`) / `line` (round points + smooth) / `pie` / `doughnut` (`holeSize` defaults to 55%). One full-width chart, or multiple `charts: [...]` side by side at half width. Palette comes from the theme accents; pie/doughnut use `showPercent` + `outEnd` labels with the legend at the bottom
- Content area
- Thin footer divider + page number bottom-left

### 4.5 Data page
- 5-color swatch showcase
- Tables use blue headers + zebra stripes
- Charts: 5 colors (blue/cyan/green/orange/gray)

### 4.6 Closing
- Full-canvas deep blue background + geometric overlays
- Central "Thanks" 88pt Bold white
- Tencent logo bottom-left

### 4.7 Image pages (image_text / full_image)
- `image_text`: 50/50 split of the content area — image on `side` (default right), text/bullets on the other half; caption under the image; cover/contain fit; no text → full-width image. Coordinates: image box x0.4 (side left) / x6.865 (default right), y1.7, w6.065, h = 4.8 − caption reserve (0.34) − conclusion reserve (0.55); standard content header (kicker + blue title + page number) still applies
- `full_image`: full-bleed image page: image 0,0,13.33,7.5 at cover/contain (contain letterboxes on deep blue 0052D9); optional white overlay title/caption/Source on a bottom scrim (html gradient / stacked translucent bands, y3.15 / y5.4); no header, footer, or page number on this page

### 4.8 Diagram page (diagram)
- Declarative topology (`nodes` + `edges`) run through a deterministic solver — no hand-positioned shapes. Three layouts: `layers` (nodes grouped into horizontal tinted lane bands — DDE7F8 / E5F3F8 / EBF3DC, blue/cyan/green soft tints), `pipeline` (labeled horizontal main flow with an optional bypass row above; bypass edges dashed by default), `flow` (longest-path levels left→right; decision diamonds route exits above/below, other skip edges elbow around the stack)
- Node kinds: `default` (white fill + primary blue 0052D9 border) / `store` (cylinder, DDE7F8 fill + 0052D9 border) / `external` (dashed 97A4AD outline, no fill) / `decision` (diamond, FDEFD8 fill + FBAE40 border); edges 97A4AD at 1.25pt, solid or dashed, italic labels
- Standard content header (kicker + blue title + page number) still applies; solver box x0.4, y1.7 down to contentYBottom 6.5

### 4.9 Poster page (poster)
- Engine chrome only: header band over the top 16% of the canvas (primary blue 0052D9) with white h1 title + optional subtitle + right-aligned meta in accent yellow FBAE40; 0.06in FBAE40 divider strip under the band; footer strip over the bottom 5% (F5F5F5, muted text). No content header, no page number
- Content = up to 6 regions positioned as canvas fractions (x/y/w/h × 13.33 × 7.5), clamped into the free area between band and footer. Region blocks: `kpi` (≤4 panel cards) / `bullets` (≤6) / `text` (≤240 chars) / `callout` (accent tint + left accent bar) / `pipeline` (≤4 nodes via the pipeline solver) / `image` (fit + caption)

## 5. Component Library

- **Tencent 5-color swatches**: fixed 5 colors, others forbidden
- **Diagonal-cut decoration**: top-right 1/5 area, deep blue/gray semi-transparent trapezoids
- **Geometric overlays**: large rectangle bottom-left + small rectangle bottom-right (semi-transparent)
- **Section large number block**: blue rounded square + white text
- **Agenda numbers**: solid blue squares + white digits
- **Chart legend small labels**: supplement color #FBAE40 (chart scenarios only)
- **icon_grid**: square icon containers 0.7in + Unicode geometric glyphs + four colors (blue/cyan/green/orange); `it.icon` single glyph, `it.scheme` picks the color, `it.label/desc` the text
- **step_flow**: soft-color step cards 1.15in + primary-blue number blocks + scheme-color titles + gray descriptions + → arrows between cards; supports `[label, desc, scheme]` tuples
- **image**: Content image (image_text/full_image) — src: data-URI or path relative to content JSON; fit cover/contain; caption; scrim on overlay text; no colors from content
- **diagram/poster region blocks**: kpi · bullets · text · callout · pipeline · image — solver-driven geometry, theme tokens only

## 7. Samples

- `examples/sample-content.json` (default): 13 pages from the original file 《腾讯模版.pptx》 — cover / agenda / 3 sections / 3 content-type pages / 4 chart style references. Shows how the "graphic color reference" and "text color reference" palettes are applied.
- `examples/sample-content-gallery.json` (**page-style gallery**): a 25-page "all layouts × charts × icons × components" quick-reference booklet. Covers 9 content layouts (two-column / three-column / data / **charts (bar/line/pie+doughnut)** / KPI / timeline / team / comparison / quote) + an 8-item icon grid + a 4-step flow + a 5-color swatch combo page. **Comparison layout centers both columns as a whole**: columns start at x0=0.715 (total width 11.9, 13.33 canvas with equal 0.715in margins), and the arrow badge center aligns to the gap center 6.665 and the content-area vertical center 4.0. The gallery includes image_text and full_image pages using assets/sample-photo.png (resolved relative to the examples JSON), plus diagram (layers/pipeline/flow) and poster pages.

- No colors outside the 5-color primary palette (yellow #FBAE40 allowed only in chart legends / small labels)
- No cards with overly large corner radii (rectRadius ≤ 0.08)
- No text overflow
- No decorative bars/lines (diagonal-cut color blocks are the only decoration)
- No emoji as icons
- No long text blocks (≤ 80 characters per slide)
