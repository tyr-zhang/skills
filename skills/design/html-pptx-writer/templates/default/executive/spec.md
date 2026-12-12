# Executive Boardroom Template Spec

Executive briefings / board materials. Character: restrained, trustworthy, banking-grade formality.

## 1. Design Principles

- Dark-light sandwich: navy cover and closing, pure white content pages — authority comes from whitespace and contrast, not decoration
- Gold appears in only three places: cover kicker, section numbers, key data deltas — under 5% of the page
- Serif Cambria only for titles and big numbers; body text is always Calibri
- Generous whitespace on every page; density deliberately kept low (each executive page makes one point)

## 2. Color System

| Role | Hex | Usage |
|------|-----|------|
| Primary / dark background | `16243D` | Cover/closing full-bleed background, titles, KPI numbers, timeline dots |
| Accent (gold) | `C9A227` | Kicker, section numbers, deltas, date annotations |
| Body text | `1F2937` | Content page body |
| Body text on dark | `FFFFFF` | Dark-page titles |
| Secondary text on dark | `A9B4C6` | Dark-page subtitles/contact |
| Secondary text | `6B7280` | Captions, labels, page numbers |
| Card fill | `F7F9FC` | blocks cards, light gray surfaces |
| Ghost number | `EDF1F6` | Section page oversized number (200pt) |
| Gridlines | `E5E7EB` | Chart valGridLine, timeline connector |

Forbidden: any other color; `#` prefix; 8-digit hex.

## 3. Fonts and Sizes

- Titles: Cambria Bold — cover 38pt, page titles 24pt, section titles 30pt
- Body: Calibri 14-15pt with relaxed spacing (paraSpaceAfter 10-12pt)
- KPI numbers: Cambria Bold 34pt; captions 11pt gray
- Kicker: Calibri 11pt, charSpacing 3, all caps

## 4. Layout

- Canvas `LAYOUT_16x9` (10" × 5.625"), page margin 0.5"
- **Cover**: navy full bleed; gold kicker (date · author) centered at y≈1.05; serif white title centered; subtitle A9B4C6; footer at the bottom
- **Agenda**: gold serif numbers 01/02… + topics; two columns beyond 6 items
- **Section**: 200pt ghost number on the right (EDF1F6) as the motif; "SECTION NN" gold label + serif title on the left
- **Content**: title + bullets, or blocks (2-column rounded cards on F7F9FC, navy bold header + gray text inside)
- **Two-column**: bullets/text left (x0.6 w4.1), chart/KPIs/list right (x5.1 w4.3)
- **Data**: up to 4 KPIs in a row (34pt centered value + label + gold delta), optional native chart in the lower half
- **Timeline**: up to 5 horizontal steps, navy numbered circles 0.42" + gray connector; gold dates above the circles
- **Closing**: navy full bleed + serif "Thank You" + contact
- **Image + text (`image_text`)**: 50/50 split of the content area — image on `side` (default right), text/bullets on the other half; caption under the image; cover/contain fit; no text → full-width image. Coordinates: image box x0.5 (side left) / x5.175 (default right), y1.5, w4.325, h = 3.5 − caption reserve (0.3) − conclusion reserve (0.45); page title as on content pages (Cambria h2)
- **Full image (`full_image`)**: full-bleed image page: image 0,0,10,5.625 at cover/contain (contain letterboxes on navy 16243D); optional white overlay title/caption/Source on a bottom scrim (html gradient / stacked translucent bands, y≈2.36 / y≈4.05); no header, footer, or page number on this page
- **Diagram (`diagram`)**: declarative topology (`nodes` + `edges`) → deterministic solver, no hand-positioned shapes. Layouts `layers` (horizontal tinted lane bands F7F9FC / EDF1F6 / E5E7EB) / `pipeline` (labeled horizontal main flow with an optional bypass row above; bypass edges dashed by default) / `flow` (longest-path levels left→right; decision diamonds route exits above/below, skip edges elbow around the stack). Node kinds: `default` (white fill + navy 16243D border) / `store` (cylinder, FFF8E8 + gold C9A227) / `external` (dashed gray 6B7280, no fill) / `decision` (diamond, FFF8E8 + C9A227); edges 6B7280 at 1.25pt, solid or dashed. Inline Cambria h2 title (no content header, no page number); solver box x0.5 / y1.5 / w9.0 / h3.4 (h3.1 when a Source line renders)
- **Poster (`poster`)**: engine chrome only — header band over the top 16% of the canvas (navy 16243D) with white h1 title + optional subtitle + right-aligned gold C9A227 meta; 0.06in gold C9A227 divider strip under the band; footer strip over the bottom 5% (EDF1F6, gray text). No content header, no page number. Up to 6 regions positioned as canvas fractions (x/y/w/h of the 10" × 5.625" canvas), clamped into the free area between band and footer; region blocks `kpi` / `bullets` / `text` / `callout` / `pipeline` / `image`

## 5. Charts

Native `addChart`: bar primary 16243D, line primary, doughnut four-color rotation (16243D/C9A227/5B708C/A9B4C6). Axis text 6B7280 10pt, valGridLine E5E7EB 1pt, no catGridLine, single series no legend, showValue on.

## 6. Don'ts

- Decorative bars, title underlines, full-width headers/footers, single-side card borders
- Default blue, beige backgrounds
- Text overflow; centered body text (titles may center)
- Screenshot charts (native addChart required)

## 7. Samples

- `examples/sample-content-gallery.json` (18-page gallery): includes image_text and full_image pages using assets/sample-photo.png (resolved relative to the examples JSON), plus diagram (layers/pipeline/flow) and poster pages.
