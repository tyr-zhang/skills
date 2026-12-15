---
name: pptx-writer
description: "Create, edit, and read .pptx/.potx presentations with a pluggable brand/scenario template system. Use when the user asks to make a PPT, write a deck, generate a presentation, build slides, prepare a report deck or pitch deck, or needs to create, edit, or extract .pptx/.potx content — even without naming a template: when creating a new deck, pick the template automatically (explicit choice > brand match > content-driven > built-in default family). Do NOT use for: non-PPTX documents such as Word/Excel; FusionBank-branded custom decks (handled by the fusionbank-pptx skill); or turning an existing PPT file into reusable .potx template assets (handled by the ppt-template-generator skill)."
license: Proprietary. LICENSE.txt has complete terms
metadata:
  pattern: pipeline
  author: tyrzhang
  version: 1.0.0
---

# PPTX Writing Skill (Pluggable Template System)

`.pptx` is a ZIP package of XML files. This skill is derived from Anthropic's official pptx skill, keeping its core capabilities (pptxgenjs creation, XML editing, reading, QA) while adding a **pluggable brand/scenario template system**: when a template exists, use it; when none does, fall back intelligently.

## Important

1. **Every new deck goes through template selection first** (see step 2 of the workflow); do not hand-write pptxgenjs from scratch. Only take the bare-writing path when the user explicitly asks for "fully custom" or a template genuinely does not fit.
2. **Never write color values with a `#` prefix or as 8-digit hex**. Use `color: "FF0000"`. A `#` or alpha channel **corrupts the file outright**. Template colors always come from that template's `meta.json` `color_scheme`.
3. **QA is a mandatory step, not optional**. Every generated deck must pass content QA + file QA (validate.py) + visual QA before delivery; any defect must be fixed and QA re-run.
4. **Charts must use native `addChart()`**; screenshots/pasted images are forbidden (except chart forms PowerPoint has no native support for, such as Sankey/network diagrams).
5. **No decorative color bars / title underlines** — these are the signature tell of AI-generated slides. Use whitespace, background color blocks, and icon circles instead.

## Workflow

### 1. Task routing

| Task | Method |
|---|---|
| **Create** a new deck | Template selection (below) → generate with `pptxgenjs` |
| **Edit** an existing deck / .potx template | unzip → edit `ppt/slides/slideN.xml` → zip (see the "Editing" section) |
| **Read** content | `markitdown deck.pptx`; visual grid: `python scripts/thumbnail.py deck.pptx` |

### 2. Template selection (first step of the Create flow)

Selection priority, high to low:

```
1. User explicitly names a template (e.g. "use the executive template")
   → load templates/<id>/ directly (grouped paths like default/executive are supported)

2. User provides brand keywords / company name
   → python scripts/select_template.py "<user description>" scores against each meta.json's tags/industry/mood

3. Content-driven auto selection (default fallback)
   → select_template.py outputs Top-K candidates; the model picks one or asks the user

4. No match at all
   → the closest built-in template under templates/default/ (executive/pitch/report/minimal),
     or fall back to the fully custom path (only now consult the "Design Guide" below)
```

Run `python scripts/list_templates.py` first to see all available templates; when unsure, score with `select_template.py`.

### 3. Content structuring

When the user provides an outline/source material, first convert it into the unified content JSON (schema in `references/content-schema.md`):

```json
{
  "meta": { "title": "...", "subtitle": "...", "author": "...", "date": "...", "template": "default/executive" },
  "slides": [ { "type": "cover", "title": "..." }, { "type": "agenda", "items": ["..."] } ]
}
```

Use only `type` values that the chosen template implements (`meta.json → supported_slide_types`). Which pages each template has, what each is for, and how much content each holds are in `references/page-selection.md`.

**Choose each page from its content, not from the samples:**

1. List the deck's pages from the source material. For each page, decide the point it makes and the shape of its material: argument, parallel points, figures, a series, an ordered sequence, a relationship between parts, a comparison, a table, an image.
2. Look the shape up in the selection table in `references/page-selection.md`. Use that template page only when the material already has the shape the page is built for and fits its capacity.
3. When no page matches, use `content` with the blocks that fit the material, or split the page by sub-topic.

Never add, drop, merge, or rewrite content to make it fit a page — including to make the deck more varied. Layout variety is a result of varied content, not a target.

Structural pages are optional, not a skeleton to copy:

- `agenda`: only for a deck of roughly ten pages or more with at least three real parts.
- `section`: only before a part with ≥2 content pages, and keep agenda + section pages together fewer than the content pages.
- `closing`: when the deck is presented to an audience, or the user or brand convention calls for one. A deck that is read rather than presented ends on its last content page.

The two example files are references, not models; neither their page order nor their copy carries into a user deck. After choosing a page type, read its entry in `sample-content-gallery.json` for that template's field syntax. Use `sample-content.json` only to gauge typical copy length per page.

### 4. Generation

Three paths, decided by what the template directory contains:

| Template directory contains | How to generate |
|---|---|
| `gen_ppt.js` (executable template) | `node scripts/render_template.js --template <id> --content content.json --out out.pptx` |
| `spec.md` only (design spec) | Hand-write a temporary pptxgenjs script per spec.md (palette/font sizes/layout taken from the spec; obey the pitfalls below) |
| No matching template | Fully custom: write bare pptxgenjs + follow the "Design Guide" |

Unified contract for `gen_ppt.js`: export `createPresentation(content, options)`; `options.output` overrides the output path; colors/fonts in `options` override the template's default theme.

### 5. Editing an existing deck or template

Pick layouts first: `python scripts/thumbnail.py template.pptx template-thumbs` (**the second argument is required**; the default value `thumbnails` would overwrite other decks' grid images in the same directory). Pair with `markitdown` to map each content section onto the template page whose layout fits that section's content shape (figures, sequence, comparison, relationship, text). Do not pile everything onto title+bullets pages, and do not force a section onto a layout built for a different shape.

```bash
python3 -c "import sys,zipfile; zipfile.ZipFile(sys.argv[1]).extractall('unpacked')" deck.pptx
python scripts/add_slide.py unpacked/ slide2.xml --after slide2.xml   # duplicate a page (with all package bookkeeping); prints the new page path
# Reorder/delete pages = edit <p:sldIdLst> in ppt/presentation.xml
python scripts/clean.py unpacked/                                     # after deleting pages, clean up orphan slide/media/rels
# Edit ppt/slides/slideN.xml contents
(cd unpacked && rm -f ../out.pptx && zip -Xr ../out.pptx .)           # must zip from inside the directory; rm first or deleted parts linger
python scripts/office/validate.py out.pptx --original deck.pptx
```

Iron rules for editing:

- **Structural operations (add/delete/reorder) come before content edits**. `add_slide.py` copies the slide file verbatim — editing first and then duplicating clones your edits away too; `clean.py` deletes any slide not listed in `<p:sldIdLst>`.
- **Never copy slide files by hand** — `add_slide.py` handles all registration a new page needs. When operating on files directly, pass `-o out.pptx`, otherwise it rewrites the input file in place.
- For scripted XML transforms, parse with `defusedxml.minidom`; `xml.etree.ElementTree` rewrites namespace prefixes and corrupts the deck.
- **Template slots ≠ source entries**: when the template has 4 members and the source material has only 3 people, delete the 4th person's entire group (image + text box), not just the text.
- One `<a:p>` per list item; never merge items into a single paragraph. Copy the adjacent `<a:pPr>` to preserve spacing; for titles/inline labels that should be bold, add `b="1"` on `<a:rPr>`.
- Text with leading/trailing spaces needs `xml:space="preserve"` on `<a:t>`.
- Convert legacy `.ppt` files first: `python scripts/office/soffice.py --headless --convert-to pptx file.ppt`. The unpack/repack flow is the same for `.potx`, keeping the `.potx` extension on output.
- Three python-pptx pitfalls: it cannot duplicate a slide (only `add_slide(layout)`); `text_frame.text = "..."` collapses paragraphs into a single unstyled run (assign `run.text` instead); it cannot read the SVG/EMF that template word art commonly uses (`add_picture` raises `UnidentifiedImageError`).

### 6. QA (mandatory; see the QA section below) → Deliver

When delivering, state which template was used and how the theme was determined.

## Scripts

Paths are relative to this skill's directory.

| Script | Purpose |
|---|---|
| `scripts/list_templates.py` | List all templates (id, name, version, priority, supported slide types, gen/spec availability) |
| `scripts/select_template.py "<description>" [-k 5]` | Score every meta.json by content features and output Top-K candidates (JSON) |
| `scripts/validate_template.py templates/<id>` | Template directory validity check (required meta fields, loadable gen_ppt.js, color value format, etc.) |
| `scripts/render_template.js --template <id> --content <json> --out <pptx>` | Unified render entry point: loads the template's gen_ppt.js and executes createPresentation |
| `scripts/thumbnail.py deck.pptx [prefix]` | Labeled grid image of all slides, for choosing layouts (.pptx only) |
| `scripts/add_slide.py unpacked/ slide2.xml [--after slideN.xml]` | Duplicate slide/slideLayout with package bookkeeping; also accepts a .pptx directly with `-o` |
| `scripts/clean.py unpacked/` | Delete slides, media, and rels that are no longer referenced (run after `<p:sldIdLst>` is finalized) |
| `scripts/office/validate.py deck.pptx [--original src.pptx]` | Schema/relationship/content-type/chart/slide checks; every failure includes a fix |
| `scripts/office/soffice.py --headless --convert-to pdf deck.pptx` | LibreOffice wrapper (bare `soffice` hangs) |

## Pitfalls

### pptxgenjs (applies to template code and ad-hoc scripts alike)

- **Set `pres.layout` before adding slides**. The default `LAYOUT_16x9` is **10" × 5.625"**, not 13.3" wide. Out-of-bounds coordinates are written without complaint — the shape simply does not appear.
- **Color values: no `#`, no 8-digit hex** (see "Important"). Transparency uses `transparency: 0-100` (fills/images) or `opacity: 0.0-1.0` (shadows); swapping the two is silently ignored.
- **pptxgenjs mutates the option objects you pass in** (converting to EMU on first use). Never reuse a `shadow`/options object across two `add*` calls — create a new one each time.
- **Shadow `offset` must be ≥ 0**; negative values corrupt the file. For an upward shadow use `angle: 270` + a positive offset.
- **`letterSpacing` is silently ignored**; the real name is `charSpacing`.
- **Bulleted lists**: `bullet: true` on every item; never write a literal `•` (double bullets). Set `breakLine: true` on each array item except the last. Use `paraSpaceAfter` for paragraph spacing, not `lineSpacing` (it creates large gaps).
- **One `new pptxgen()` per output file**; never reuse instances.
- **`rectRadius` only takes effect on `ROUNDED_RECTANGLE`**.
- **Gradient fills are not supported** — when you need a gradient, use a gradient image as the background.
- **Text boxes have built-in padding**: set `margin: 0` when text must align with shapes/lines/icons.
- **Speaker notes go through `slide.addNotes("...")`**, not a text box on the page.
- **Charts are bare by default**: set `showTitle` + `title`, `showValue: true` + `dataLabelPosition`, `chartColors: [...]` (taken from the template palette), and mute the axes (`catAxisLabelColor`/`valAxisLabelColor`, `valGridLine: { color, size }`, `catGridLine: { style: "none" }`, `showLegend: false` for single series).
- **Stacked bar/column charts accept only `ctr`/`inEnd`/`inBase` for `dataLabelPosition`**; `outEnd` **corrupts the file**.
- **For combo charts with `secondaryValAxis`/`secondaryCatAxis`, the options must include both `valAxes` and `catAxes` (two entries each)**. Without them, pptxgenjs writes undeclared axis ids, PowerPoint drops the chart, and the file reports corruption.
- **Never reorder the children of `<p:presentation>`**. Moving `<p:notesMasterIdLst>` makes the same deck fail to open.
- **Icons**: render SVG with `react-icons` (`ReactDOMServer.renderToStaticMarkup`), rasterize with `sharp` at ≥256px, then `addImage({ data: "image/png;base64," + buf.toString("base64") })` — the `image/png;base64,` prefix is required.
- After `writeFile()` always run `python scripts/office/validate.py`.

### Template system

- Take template colors from `meta.json` → `color_scheme`; do not invent colors in generation code (except when overriding the theme).
- `render_template.js` and each template's `gen_ppt.js` depend on `pptxgenjs`: first try `require('pptxgenjs')` directly; on failure set `NODE_PATH` to an existing node_modules or run a local `npm install pptxgenjs`.
- When a template ships only `spec.md`, hand-written scripts must still go through full QA — a spec is a design spec, not a quality guarantee.
- When `content.slides[].type` is not in the template's `supported_slide_types`, the renderer prints a `WARNING` naming the slide and renders it as `content`; fix the page choice instead of leaving the warning (see Page-fit QA).
- Any new template must first pass `python scripts/validate_template.py templates/<id>` (full checklist in `references/template-authoring.md`).

## Design Guide (fully custom path only)

Skip this section when using a template — the theme is already defined by the template.

**Before you start**

- **Pick a palette that fits the content**: if your color scheme would still "work" dropped into a completely unrelated PPT, it is not specific enough.
- **Clear hierarchy**: one dominant color carrying 60-70% of the visual weight, 1-2 supporting colors, and one sharp accent color.
- **Dark-light sandwich**: dark cover/closing pages with light content pages; or all-dark throughout for a premium feel.
- **Define one visual motif** and carry it through the whole deck — rounded image frames, colored circle icon backdrops, etc. **Color bars/decorative strips are forbidden as motifs**.

**Reference palettes**

| Theme | Primary | Secondary | Accent |
|---|---|---|---|
| Midnight Executive | `1E2761` | `CADCFC` | `FFFFFF` |
| Forest & Moss | `2C5F2D` | `97BC62` | `F5F5F5` |
| Coral Energy | `F96167` | `F9E795` | `2F3C7E` |
| Warm Terracotta | `B85042` | `E7E8D1` | `A7BEAE` |
| Ocean Gradient | `065A82` | `1C7293` | `21295C` |
| Charcoal Minimal | `36454F` | `F2F2F2` | `212121` |
| Teal Trust | `028090` | `00A896` | `02C39A` |
| Berry & Cream | `6D2E46` | `A26769` | `ECE2D0` |

**Every page gets a visual element** — an image, chart, icon, diagram, or shape. Pure-text pages are the least memorable. Layout options: `two_column` (text + visual), `image_text` (photo + narrative), `diagram` (architecture/pipeline/flow relationships), `data`/`kpi` (big-number callouts), `comparison`, `timeline`, icon+text rows, 2x2/2x3 grids, half-bleed image with content overlay. When a source relationship is structural (systems, pipelines, decision flows), prefer a native `diagram` over prose bullets.

**Fonts**: the font name written into the .pptx is rendered by the user's PowerPoint, not by this environment. **Safe fonts** (render faithfully in QA and ship with Office): Arial, Calibri, Cambria, Times New Roman, Courier New, Bookman Old Style, Century Schoolbook. A safe serif for headings (Cambria etc.) + a safe sans-serif for body (Calibri/Arial) = contrast with zero QA risk. If the user names a non-safe font (Georgia/Trebuchet MS etc.): use it where they specified it, leave ~10% headroom in containers, and treat QA text-fit results as unreliable. **Never default to Aptos**. Font sizes: slide titles 36-44pt bold, section titles 20-24pt bold, body 14-16pt, captions 10-12pt muted.

**Spacing**: page margins ≥ 0.5"; 0.3-0.5" between content blocks, consistent throughout the deck; leave breathing room.

**Avoid list**

- Do not use the same layout on every page; do not center body text (center titles only); titles must be 36pt+ to stay clearly apart from body text
- Do not default to blue; do not use low contrast (light text on light backgrounds / dark on dark, icons included)
- **Never add title underlines, full-width header/footer bars, side vertical bars, or single-sided card outlines** — AI-generated tells; use background blocks/shadows/icons instead
- Do not default to beige/cream backgrounds (use pure white `FFFFFF` or the brand palette)
- Do not deliver overflowing text: if text does not fit, shrink the font size, split the page, or enlarge the container

## QA (mandatory)

First renders almost always have real problems — overlaps, overflow, misalignment. Find and fix them, re-render only the pages you changed, then stop.

### Content QA

```bash
markitdown output.pptx
# For template-generated decks, check for leftover placeholders:
markitdown output.pptx | grep -iE "\bx{3,}\b|lorem|ipsum|\bTODO|\[insert|this.*(page|slide).*layout"
```

Any grep hits must be fixed before delivery.

### File QA

```bash
python scripts/office/validate.py output.pptx                      # built from scratch
python scripts/office/validate.py output.pptx --original src.pptx  # template-derived (--original is required)
```

pptxgenjs emits chart XML that PowerPoint refuses to open while every other tool accepts it — python-pptx can open it, LibreOffice can render it, the XSD passes it; only validate.py catches it. Every failure includes a fix; fix it in the generator, never hand-edit the packaged XML.

### Page-fit QA

Check the deck against its source material: every page's layout matches the shape of its own content; no content was added, dropped, merged, or truncated to fill a page; every agenda / section / closing page is justified by the deck's size and structure. Treat any render-time warning — an unsupported `type`, content beyond a page's capacity — as a defect: change the page choice or split the page, then re-render.

### Visual QA

Convert to images and inspect page by page (below). Staring at generation code too long makes you "see what you expected" rather than "what actually rendered" — review the images with fresh eyes (a subagent works well). Focus: **text overflow/truncation (first priority; the most frequent defect and always user-visible)**, overlapping elements, footnotes colliding with content, spacing < 0.3", margins < 0.5", inconsistent alignment, low contrast, misplaced template decorations, leftover placeholder content.

## Convert to images

```bash
python scripts/office/soffice.py --headless --convert-to pdf output.pptx
rm -f slide-*.jpg
pdftoppm -jpeg -r 150 output.pdf slide
ls -1 "$PWD"/slide-*.jpg
```

After fixes, re-run all four commands — the PDF must be regenerated from the edited .pptx.

## Dependencies

`pptxgenjs` (npm; require directly first, install on failure) · `markitdown[pptx]`, `Pillow`, `defusedxml`, `lxml` (pip) · LibreOffice (`soffice`, sandboxed wrapper in `scripts/office/soffice.py`) · `pdftoppm` (Poppler) · icon pipeline: `react-icons`/`react`/`react-dom`/`sharp`.

## References

- `references/page-selection.md` — page selection: content shape → page table, page capacities, structural-page rules, and the pages each template family implements
- `references/content-schema.md` — content JSON data model: complete field definitions and examples for every slide type
- `references/template-authoring.md` — template authoring guide: full meta.json schema, spec.md writing conventions, gen_ppt.js contract, new-template checklist and quality gates
- `references/template-design-guide.md` — brand template design guide: the complete methodology for decoding design DNA from source files (color calibration / layout motifs / component library / icons / charts / samples / QA), including the fusionbank + tencent dual case study
- `templates/default/` — built-in default template family: `executive` (executive reporting), `pitch` (fundraising roadshow), `report` (data report), `minimal` (general minimalist)
- `templates/fusionbank/`, `templates/tencent/` — brand templates (FusionBank, Tencent Docs): brand-style templates deconstructed and rebuilt from source files
- `templates/dark-tech/`, `templates/consulting/`, `templates/creative/` — general style templates (dark tech, McKinsey-style consulting, four-accent creative marketing) for differentiated scenarios
- `spec.md` inside each template directory — that template's design spec; `examples/sample-content.json` — sample input
