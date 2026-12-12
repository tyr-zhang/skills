# Minimal Clean Template Spec

General-purpose minimal / quick generation / fallback template. Character: Swiss style — hierarchy comes entirely from typography, decoration is zero.

## 1. Design Principles

- White background with generous whitespace; information never touches the edges (margin >= 0.7")
- Hierarchy relies on only three things: size, weight, gray scale — the red dot B03A2E is the only color (appears <= 3 times in the whole deck)
- All Arial; never mix fonts
- The blocks layout uses no card fill: pure two-column text with wider spacing (0.5")

## 2. Color System

| Role | Hex | Usage |
|------|-----|------|
| Primary (charcoal blue) | `36454F` | Chart primary series |
| Accent (red) | `B03A2E` | Cover/closing period, section numbers, deltas — the only color |
| Body text | `212121` | Titles and body |
| Secondary text | `757575` | Captions, kicker, page numbers |
| Closing background | `212121` | Closing page black base |
| Secondary text on dark | `BDBDBD` | Closing page contact |
| Gridlines | `E0E0E0` | Chart grid |

Gray scale sequence (doughnut etc.): `36454F, 9E9E9E, BDBDBD, E0E0E0`.

## 3. Fonts and Sizes

- All Arial. Cover title 44pt bold + red period; page titles 24pt bold; section titles 32pt
- KPI numbers 38pt bold black; body 14-15pt; captions 11pt

## 4. Layout

- Canvas `LAYOUT_16x9`, margin 0.7" (looser than the other templates)
- **Cover**: white; gray kicker top-left (date · author); 44pt black title + red period (a red `.` after the title is this template's signature); gray subtitle
- **Section**: red 28pt number → 32pt black title → gray subtitle, everything else empty
- **Content**: bullets or blocks (no card fill, two-column pure text, 0.5" column gap)
- **Two-column**: text left (w4.0), chart/KPIs/list right (x5.2 w4.2), pure whitespace between
- **Data**: up to 4 big numbers in a row (38pt) + gray labels + red deltas; optional chart below
- **Closing**: black base 212121 + 40pt white title + red period + gray contact
- **Image + text (`image_text`)**: 50/50 split of the content area — image on `side` (default right), text/bullets on the other half; caption under the image; cover/contain fit; no text → full-width image. Coordinates: image box x0.5 (side left) / x5.175 (default right), y1.5, w4.325, h = 3.5 − caption reserve (0.3) − conclusion reserve (0.45); page title as on content pages (Arial h2)
- **Full image (`full_image`)**: full-bleed image page: image 0,0,10,5.625 at cover/contain (contain letterboxes on 212121); optional white overlay title/caption/Source on a bottom scrim (html gradient / stacked translucent bands, y≈2.36 / y≈4.05); no header, footer, or page number on this page
- **Diagram (`diagram`)**: declarative topology (`nodes` + `edges`) → deterministic solver, no hand-positioned shapes. Layouts `layers` (horizontal gray-scale lane bands F7F7F7 / EBEBEB / E0E0E0) / `pipeline` (labeled horizontal main flow with an optional bypass row above; bypass edges dashed by default) / `flow` (longest-path levels left→right; decision diamonds route exits above/below, skip edges elbow around the stack). Node kinds: `default` (white fill + charcoal 36454F border) / `store` (cylinder, F3E1E0 + red B03A2E) / `external` (dashed gray 757575, no fill) / `decision` (diamond, F3E1E0 + B03A2E); edges 757575 at 1.25pt, solid or dashed. Inline Arial h2 title (no content header, no page number); solver box x0.5 / y1.5 / w9.0 / h3.4 (h3.1 when a Source line renders)
- **Poster (`poster`)**: engine chrome only — header band over the top 16% of the canvas (charcoal 36454F) with white h1 title + optional subtitle + right-aligned red B03A2E meta; 0.06in red B03A2E divider strip under the band; footer strip over the bottom 5% (F7F7F7, gray text). No content header, no page number. Up to 6 regions positioned as canvas fractions (x/y/w/h of the 10" × 5.625" canvas), clamped into the free area between band and footer; region blocks `kpi` / `bullets` / `text` / `callout` / `pipeline` / `image`

## 5. Charts

Native `addChart`: single color 36454F (doughnut uses the gray scale sequence); grid E0E0E0 1pt; no catGridLine; single series, no legend; showValue on. Minimal charts get no extra decoration.

## 6. Don'ts

- Any decoration: color bars, filled blocks, card shadows, icon circles, numbered circles
- Red appearing more than 3 times; any fourth color
- Centered body text; text overflow; screenshot charts

## 7. Samples

- `examples/sample-content-gallery.json` (15-page gallery): includes image_text and full_image pages using assets/sample-photo.png (resolved relative to the examples JSON), plus diagram (layers/pipeline/flow) and poster pages.
