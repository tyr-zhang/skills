# HTML Authoring Guide (the dialect)

How html-pptx-writer builds its single-file HTML deck. The shared engine (`scripts/lib/html_engine.js`) emits this dialect; hand-customization follows the same contract.

## Artifact model

One self-contained `deck.html`:

- `<section class="slide">` per page, 1280×720 CSS px each, absolutely positioned elements with inline geometry
- A navigation shell (progress bar, counter, keyboard/click handlers, auto-fit scaling, print CSS) wraps the pages
- Everything inline: CSS, JS, and images as `data:` URIs — the file works offline with no external assets
- The HTML **is** the deliverable; there is no downstream conversion step

## Page dialect

| Attribute | Meaning |
|---|---|
| `class="slide"` (+ `dark`) | One page; root `background-color` is the page background |
| `data-el="text"` | Text block — inline `left/top/width/height` geometry + role classes |
| `data-el="shape"` | Decorative block (rules, dots, cards, nodes); `data-shape="circle"` for circles |
| `data-el="img"` (+ `data-fit`) | Image, inlined as `data:` URI — full-bleed background (cover/closing brand assets) or content image (`image_text`/`full_image`); `data-fit="cover"` (default) crops to fill, `data-fit="contain"` letterboxes |
| `data-el="diagram"` (`.dg-layer`) | Per-slide SVG edge layer for `diagram`/poster-pipeline: edges as `<path>` (marker arrowheads, solid/dashed), store cylinders and decision diamonds as SVG silhouettes, edge labels as `<text class="dg-elabel">` |
| `data-el="region"` | `poster` region container (clips overflowing block content); children are absolutely positioned in region-local coordinates |
| `data-el="chart"` | Native HTML/SVG chart (see below) |
| `data-notes` on `.slide` | Speaker notes as plain text (kept in the DOM; not rendered) |

Rich text inside a text block: `<strong>`/`<b>`, `<em>`/`<i>`, `<span style="color:...">`.

## Charts (native HTML/SVG — no libraries)

| `chart.type` | Builder | Rendering |
|---|---|---|
| `bar` | `renderBarChart` | CSS flex columns, value labels above bars, category labels below; bar height = value / max |
| `line` | `renderLineChart` | SVG polyline + dots, horizontal grid lines, SVG value/category labels |
| `doughnut` | `renderDoughnutChart` | SVG `stroke-dasharray` segments on rotated circles + HTML legend with percentages |

All colors come from the theme palette (`primary/secondary/accent/muted/ghost` in order). Single series only (content-schema rule).

## Theme derivation (no hardcoded colors, ever)

The engine builds CSS variables from meta.json:

- `color_scheme` → `--c-primary/-secondary/-accent/-bg-dark/-bg-light/-text/-text-dark/-muted/-muted-dark/-surface/-ghost`
- `typography` → `--f-head/--f-body/--s-h1/--s-h2/--s-body`, where pt→px is scaled by the template's layout (`LAYOUT_16x9` = 10in → 1pt = 1.778px; `LAYOUT_WIDE` = 13.333in → 1pt = 1.333px)
- Dark-page rule: `cover`/`section`/`closing` use `background_dark` when it is genuinely dark (luminance < 0.42), else `background_light`
- `brand_assets.logo_text`/`logo_color` → wordmark on cover/closing; `cover_bg`/`end_bg` → background images

### theme.css overrides

A template may ship `templates/<id>/theme.css`; the engine appends it after the base stylesheet. Rules:

- Override the CSS variables or geometry only — never introduce new colors (breaks brand consistency across the two skills)
- Keep additions to the same selectors the engine emits (`t-card`, `t-kpi`, `t-title`, …)
- Gradients ARE allowed here (unlike pptx output) — but only via the existing background variables, and only when the template's spec.md calls for them

### Diagrams & poster

- `diagram` runs a deterministic layout solver (identical math in both engines) over the declared topology — content declares `nodes`/`edges`/`layout`, never coordinates. Lane bands tint via `blend(background_light, primary, 0.06/0.12/0.18)`, so they adapt per template automatically, including dark `background_light` values (dark-tech).
- Edge routing: layers/pipeline use facing-port lines (pipeline labels above the node row, bypass edges dashed); flow computes levels by longest-path, stacks same-level nodes vertically, routes cross-level edges as elbows, and spreads a decision's two branches via its top/bottom vertices. Malformed input degrades with a console warning — it never throws.
- Node kinds: `default` rounded rect (`dg-node`), `store` SVG cylinder, `external` dashed muted rect, `decision` SVG diamond. Store/decision text lives in a transparent `dg-bare` div over the silhouette.
- `poster` = engine chrome (header band = top 16% in `primary` with contrast text + accent divider; footer strip = bottom 5% in `ghost`) + up to 6 `regions`, each positioned in fractions of the canvas and clipping its block content (`data-el="region"`). Region blocks reuse the block vocabulary: kpi / bullets / text / callout / pipeline (the same solver at region scale) / image.
- Marker ids in the edge SVG are unique per emitted slide (`dgA<n>` counter) — all slides share one DOM.

## Deck shell behavior

- Auto-fit: the deck scales to fit any window (`min(vw/1280, vh/720)`), recomputed on resize
- Navigation: `←→/↑↓/Space/PageUp/PageDown/Home/End`, click zones (right 70% next, left 30% previous), `F` fullscreen, `#N` hash deep-links
- Print CSS (`@media print`): all slides visible, one per page via `@page { size: 1280px 720px }`, UI chrome hidden — this is the PDF export path
- Speaker notes live in `data-notes` attributes (searchable in the file, not rendered)

## Known limits (v1)

- **Fonts render on the viewer's machine** — meta typography names fall back to web-safe stacks; preview on an Office-less machine to see fallbacks.
- **Single-series charts only** (schema rule); multi-series needs an engine extension.
- **Layout geometry constants** (margins, card sizes, timeline spacing) live in `html_engine.js`; they are tuned for the 9 templates and apply uniformly.
- **Content images are inlined as data URIs** — each image adds ~1.37× its file size to deck.html, and relative `image.src` paths resolve against the content JSON's directory at render time.
- **Missing/unreadable `image.src` never fails the deck** — the engine renders a muted placeholder box, keeps all text, and prints a console warning.
- **No build step** — hand-edits to a rendered deck.html are possible but get overwritten on re-render; always edit content.json/theme.css and re-render.

## Adding a template

1. Copy the new template's `meta.json` (id/name/color_scheme/typography/layout/supported_slide_types/tags), `spec.md`, and `examples/` into `templates/<id>/` — same fields as pptx-writer templates.
2. Optionally add `theme.css` per the rules above.
3. No `gen_ppt.js` needed — the shared engine renders it.
4. Verify: render the sample end-to-end and QA in the browser; run pptx-writer's `validate_template.py` off meta.json if useful.
5. Record the template's pages in `references/page-selection.md` (§3 capacities, §5 pages by template family) — keep that file identical to pptx-writer's copy.

## QA expectations

- The browser rendering IS the artifact — page-by-page visual inspection is the primary gate.
- Content QA: search the HTML for placeholders; check `data-notes` against page copy.
- Print QA: `Cmd/Ctrl+P` preview should show one slide per landscape page, no UI chrome.
