# Data Report Template Spec

Data report / quarterly review / ops retrospective. Character: clean, trustworthy, charts as first-class citizens.

## 1. Design Principles

- Light F8FAFC base + teal 0F766E primary — easy on the eyes for long data sessions
- Data always lives in white cards (with a light shadow); cards are the report's "table cells"
- Charts over words: if a chart can say it, don't use bullets
- Density can run higher than pitch/executive, but card gaps stay a uniform 0.3"

## 2. Color System

| Role | Hex | Usage |
|------|-----|------|
| Primary | `0F766E` | Title emphasis, KPI numbers, chart primary series |
| Secondary | `14B8A6` | Section page big number, cover date |
| Accent | `0D9488` | Delta annotations |
| Cover/closing background | `134E4A` (deep teal) | Cover/closing full bleed |
| Content page background | `F8FAFC` | Base of all content pages |
| Card fill | `FFFFFF` | Data cards (shadow: 0F766E 10% blur4) |
| tint | `E6F4F2` | Section page band, comparison card headers |
| Body text | `1E293B` / secondary `64748B` | Text |
| Text on dark | `FFFFFF` / secondary `99B8B4` | Cover/closing text |
| Gridlines | `E2E8F0` | Chart valGridLine |

Multi-color chart series (use in order): `0F766E, 14B8A6, 94A3B8, F59E0B, 64748B`.

## 3. Fonts and Sizes

- Calibri throughout (data reports keep one font for a dashboard feel)
- Cover title 36pt bold; page titles 24pt bold; KPI numbers 26-27pt bold
- Body 13-14pt; captions 11pt

## 4. Layout

- Canvas `LAYOUT_16x9`, page margin 0.5"
- **Cover**: deep teal full bleed; teal date kicker → white 36pt title → subtitle → prepared-by info at the bottom
- **Contents**: teal square numbers + list; two columns beyond 6 items (max 12)
- **Section**: full-width tint band (y1.55 h2.5) + 60pt teal big number + 28pt title
- **Content**: blocks = white card grid (teal bold header + gray text); or bullets
- **Two-column**: bullets/text left; chart in a white card right (5.0,1.4,4.5,3.7) or stacked KPI white cards (with the delta on the right)
- **Data**: up to 4 KPI white cards in a row (value 27pt + label + delta) + full-width chart card below
- **Comparison**: two white cards + tint rounded headers (current/previous period, A/B options)
- **Closing**: deep teal full bleed + "End of Report" + sign-off
- **Image + text (`image_text`)**: 50/50 split of the content area — image on `side` (default right), text/bullets on the other half; caption under the image; cover/contain fit; no text → full-width image. Coordinates: image box x0.5 (side left) / x5.175 (default right), y1.5, w4.325, h = 3.5 − caption reserve (0.3) − conclusion reserve (0.45); page title as on content pages (Calibri h2)
- **Full image (`full_image`)**: full-bleed image page: image 0,0,10,5.625 at cover/contain (contain letterboxes on deep teal 134E4A); optional white overlay title/caption/Source on a bottom scrim (html gradient / stacked translucent bands, y≈2.36 / y≈4.05); no header, footer, or page number on this page
- **Diagram (`diagram`)**: declarative topology (`nodes` + `edges`) → deterministic solver, no hand-positioned shapes. Layouts `layers` (horizontal tinted lane bands E6F4F2 / E2E8F0 / F8FAFC) / `pipeline` (labeled horizontal main flow with an optional bypass row above; bypass edges dashed by default) / `flow` (longest-path levels left→right; decision diamonds route exits above/below, skip edges elbow around the stack). Node kinds: `default` (white fill + teal 0F766E border) / `store` (cylinder, DBEFED + 0D9488) / `external` (dashed slate 64748B, no fill) / `decision` (diamond, DBEFED + 0D9488); edges 64748B at 1.25pt, solid or dashed. Inline Calibri h2 title (no content header, no page number); solver box x0.5 / y1.5 / w9.0 / h3.4 (h3.1 when a Source line renders)
- **Poster (`poster`)**: engine chrome only — header band over the top 16% of the canvas (teal 0F766E) with white h1 title + optional subtitle + right-aligned 0D9488 meta; 0.06in 0D9488 divider strip under the band; footer strip over the bottom 5% (tint E6F4F2, slate text). No content header, no page number. Up to 6 regions positioned as canvas fractions (x/y/w/h of the 10" × 5.625" canvas), clamped into the free area between band and footer; region blocks `kpi` / `bullets` / `text` / `callout` / `pipeline` / `image`

## 5. Charts

Native `addChart`: bar (gap 40%, outEnd labels), line (2.25pt line + circle symbols), doughnut (58% hole + bottom legend). Axis text 64748B 10pt, grid E2E8F0, no catGridLine, single series no legend, showValue on. Charts are always drawn on white cards.

## 6. Don'ts

- Decorative bars, title underlines (the section-page tint block is a background block, not a bar)
- Default blue, beige backgrounds
- KPI numbers below 20pt; screenshot charts
- Uneven card gaps (always 0.3")

## 7. Samples

- `examples/sample-content-gallery.json` (17-page gallery): includes image_text and full_image pages using assets/sample-photo.png (resolved relative to the examples JSON), plus diagram (layers/pipeline/flow) and poster pages.
