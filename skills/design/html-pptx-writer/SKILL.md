---
name: html-pptx-writer
description: Write presentation decks as a single self-contained HTML file — one styled page per slide, with keyboard/click navigation, progress UI, and print-to-PDF. Shares the exact 9-template system, content.json schema, and selection flow with pptx-writer; charts render natively as HTML/SVG; zero runtime dependencies (pure Node stdlib). Use when the user says "html ppt / html slides / 用HTML做PPT / html演示文稿 / 网页版PPT / html deck / 演示文稿网页版", wants a browser-presented deck or an easily shareable single-file presentation, or explicitly asks for the HTML pipeline. Do NOT use when the deliverable must be a .pptx file (use pptx-writer), or for editing existing .pptx decks.
license: Proprietary. LICENSE.txt has complete terms
metadata:
  pattern: pipeline
  author: tyrzhang
  version: 1.1.0
---

# HTML Deck Writer (HTML-Native Presentation Pipeline)

Sibling of `pptx-writer` with the same content.json schema and the same 9 templates. The difference is the **artifact**: the output is a single self-contained `deck.html` — the HTML IS the deliverable, not an intermediate step. One styled page per slide, navigation shell built in, zero runtime dependencies.

## Important

1. **Every new deck goes through template selection first** (workflow step 2). The engine, not hand-written code, renders all pages.
2. **The HTML file is the deliverable.** Do not convert it to .pptx; if a .pptx is required, switch to pptx-writer instead.
3. **Colors and fonts come only from meta.json.** The engine derives every CSS variable from `color_scheme`/`typography`; never hardcode colors in custom HTML or `theme.css`.
4. **QA is mandatory** — open the deck in a browser and inspect every page before delivery.

## Workflow

### 1. Task routing

| Task | Method |
|---|---|
| **Create** a new HTML deck | Template selection → `render_html_template.js` → deck.html |
| **Edit** an existing deck | Edit content.json (or theme.css) and re-render — the repo/content stays the source of truth |
| **Export static PDF** | Open deck.html → `Cmd/Ctrl+P` (print CSS puts each slide on its own landscape page) |
| Deliverable must be **.pptx** | Use pptx-writer instead |

### 2. Template selection

Identical to pptx-writer — same 9 templates, same priority ladder:

1. User names a template → load `templates/<id>/` directly (grouped paths like `default/executive` supported)
2. Brand keywords / company name → `python scripts/select_template.py "<description>"`
3. Content-driven auto selection → Top-K candidates; pick or ask
4. No match → closest `templates/default/` family

Run `python scripts/list_templates.py` to see all templates.

### 3. Content structuring

Convert source material into the unified content JSON — field tables in `references/content-schema.md` (identical to pptx-writer's). Use only `type` values that the chosen template implements (`meta.json → supported_slide_types`). Which pages each template has, what each is for, and how much content each holds are in `references/page-selection.md`.

**Choose each page from its content, not from the samples:**

1. List the deck's pages from the source material. For each page, decide the point it makes and the shape of its material: argument, parallel points, figures, a series, an ordered sequence, a relationship between parts, a comparison, a table, an image.
2. Look the shape up in the selection table in `references/page-selection.md`. Use that template page only when the material already has the shape the page is built for and fits its capacity.
3. When no page matches, use `content` with the blocks that fit the material, or split the page by sub-topic.

Never add, drop, merge, or rewrite content to make it fit a page — including to make the deck more varied. Layout variety is a result of varied content, not a target.

Structural pages are optional, not a skeleton to copy:

- `agenda`: only for a deck of roughly ten pages or more with at least three real parts.
- `section`: only before a part with ≥2 content pages, and keep agenda + section pages together fewer than the content pages.
- `closing`: when the deck is presented to an audience, or the user or brand convention calls for one. A deck that is read rather than presented ends on its last content page.

The two example files are references, not models; neither their page order nor their copy carries into a user deck. After choosing a page type, read its entry in `sample-content-gallery.json` for that template's field syntax; where the HTML engine differs from a gallery entry, use the object forms listed in §5 of `references/page-selection.md`. Use `sample-content.json` only to gauge typical copy length per page.

### 4. Generation

```bash
node scripts/render_html_template.js --template <id> --content content.json --out deck.html
```

Pipeline inside the entry point:

1. `lib/html_engine.js` renders content.json + meta.json theme → one 1280×720 HTML page per slide (dialect: `references/html-authoring.md`)
2. The deck shell wraps all pages: keyboard (`←→/Space/PageUp/Down/Home/End`), click zones (right 70% next, left 30% previous), hash deep-links (`deck.html#3`), fullscreen (`F`), auto-fit scaling to any window size, progress bar + counter
3. Charts render natively as HTML/SVG: bar (CSS columns), line (SVG polyline), doughnut (SVG stroke segments + legend) — no chart library, no canvas

Zero runtime dependencies: the renderer uses only the Node standard library. `package.json` exists solely to isolate npm resolution; nothing needs installing.

### 5. QA (mandatory)

- **Page fit**: check the deck against its source material — every page's layout matches the shape of its own content; no content was added, dropped, merged, or truncated to fill a page; every agenda / section / closing page is justified by the deck's size and structure. Treat any render-time warning — an unsupported `type`, content beyond a page's capacity — as a defect: change the page choice or split the page, then re-render.
- **Visual**: open `deck.html` in a browser and step through every page — check overflow, spacing, contrast, placeholder leftovers. This is the primary QA (the browser rendering IS the artifact).
- **Content**: search the HTML for placeholder patterns (`TODO`, `lorem`, `[insert`), and confirm every slide's text against the source material.
- **Notes**: each slide carries speaker notes in its `data-notes` attribute (visible in DevTools) — verify they match the page.
- **Print**: spot-check `Cmd/Ctrl+P` output — one slide per page, correct size.

### 6. Deliver

Hand over the single `.html` file (self-contained: inline CSS, data-URI images, inline JS — no external assets unless the template ships brand image files). State which template was used.

## Pitfalls

- **Fonts render on the viewer's machine**: meta typography names (e.g. Cambria, TencentSans) fall back to the engine's web-safe stacks when missing. Preview on a machine without Office fonts to see the fallback.
- **Layout sizes differ per template**: `LAYOUT_16x9` = 10in and `LAYOUT_WIDE` = 13.333in map to different px/pt scales (`pt2px` in the engine). Never assume one scale when hand-tuning geometry.
- **Single-series charts only** (schema rule). The SVG builders take one `values[]` array.
- **Brand templates keep their Chinese slide-content data** (fusionbank/tencent) — rendered verbatim; that is content data, not a localization bug.
- **The deck is a web page**: text selection works, images are data URIs, and the file opens offline. Don't add external CDN assets — keep it self-contained.

## Scripts

| Script | Purpose |
|---|---|
| `scripts/render_html_template.js` | Unified entry: content.json + template → single-file deck.html |
| `scripts/generate_samples.js` | Batch: render every template's bundled sample content into `output/samples/*.html` (`--variant both\|gallery`, `--template <id>`, `--clean`) |
| `scripts/list_templates.py` | List templates (id, name, version, supported types) |
| `scripts/select_template.py "<desc>"` | Score templates against content features, Top-K JSON |
| `scripts/lib/html_engine.js` | content.json + meta.json theme → per-slide HTML + deck shell |
| `scripts/compare_decks.py` | Consistency gate vs pptx-writer: slide count/canvas/bg/chart types/content word overlap/palette, per template (needs a .pptx built by pptx-writer for the same content.json) |

## Dependencies

Node.js (stdlib only — no npm packages, no browser automation, no chart libraries). A browser to present the deck; `Cmd/Ctrl+P` (or Ctrl+P) for PDF export.

## References

- `references/content-schema.md` — content JSON data model (copied from pptx-writer, identical)
- `references/page-selection.md` — page selection (identical to pptx-writer's): content shape → page table, page capacities, structural-page rules, the pages each template family implements, and the field forms the HTML engine accepts
- `references/html-authoring.md` — the page dialect, deck shell behavior, chart builders, theme.css guide
- `templates/` — the same 9 templates as pptx-writer (templates/ tree byte-identical, including the inert gen_ppt.js copies)
