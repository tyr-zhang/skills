# Brand Template Design Guide

> A **design methodology** from brand source files to a usable template. The mounting mechanism (directory conventions / meta.json schema / gen_ppt.js contract) is in `template-authoring.md`; this guide answers "how to design something good-looking, systematic, and maintainable". All conclusions are distilled from two real-world case studies: fusionbank ("VB数字人分享.pptx") and tencent ("腾讯模版.pptx").

## 0. Design workflow overview

```
Brand decoding → Color system → Layout language → Component library → Sample system → QA validation
   ↑___________________________________________________|
              iterate in a loop after every visual spot check
```

The five stages are not a waterfall: every rasterized spot check that uncovers a problem (misaligned arrows, text wrapping, clashing colors) goes back to the corresponding stage for a fix, then runs the render chain again.

## 1. Brand decoding: extract the design DNA from source files

After receiving the brand's PPTX, unpack it and do three things:

1. **Extract colors from theme**: after `unzip`, read `<a:clrScheme>` in `ppt/theme/theme1.xml`. If it is all default Office colors (4472C4 etc.), skip it — the real colors live in the slides, not the theme.
2. **Frequency counting**: walk `ppt/slides/*.xml` + `slideLayouts/*.xml` + `slideMasters/*.xml`, count the occurrences of `<a:solidFill><a:srgbClr val="XXXXXX">`, and output a "color × count" ranking.
3. **Context assignment**: for high-frequency colors (top 15), judge their purpose from shape context — the same color value appearing in `<a:rPr>` (text color) versus in the `<a:solidFill>` of a shape (shape fill) means completely different things.

**Classify and place**: split the high-frequency colors into four categories, which directly determine the later theme structure:

| Category | fusionbank, measured | tencent, measured |
|---|---|---|
| Text color ladder | gray-700/600/500 (374151/4B5563/6B7280), 3 steps in one monochrome family | 3 steps of dark gray + muted gray 97A4AD |
| Shape accent colors | orange family F7931E/FF6B00 + 5 accent colors | dominant blue 0052D9 + 4 supporting colors |
| Card tinted backgrounds | 7 light backgrounds (saturation <15%) | mostly light blue backgrounds |
| Warning color | E63E31 (negative scenarios only) | no dedicated warning color (restrained blues) |

**Key judgment**: the source file's text color ladder (the gray family) is usually directly usable; shape colors need aesthetic calibration (see §2.3).

## 2. Color system: a three-tier palette structure

A single `colors` object is not enough — both case studies evolved into three tiers:

### 2.1 theme.colors (semantic colors)

Named by **role** rather than color name; the renderer only knows roles:

```js
colors: {
  primary, primaryDeep, secondary,      // 2-3 brand primary colors
  blue, purple, green, red, yellow, teal, // shape accent colors (per brand measurements)
  text, textSub, textMuted,             // 3-step text ladder (calibrated from source files, untouched)
  line, bg, bgGrid,                     // lines / backgrounds / textured backgrounds
}
```

### 2.2 CARD_SCHEMES (card color keys)

Content cards pick colors by semantic key (`orange/blue/purple/...`), each key mapping to a set of `{ bg: tinted background, bar: brand-colored top bar }`. Keep tinted-background saturation at **10-15%** — measured on Tailwind's 100 step (DBEAFE), it comes out too vivid; the production-validated value (E8EEFA) is more stable.

### 2.3 CHART_COLORS (chart series colors)

Chart series colors live in their own array, with a deliberate ordering: color 1 must be the brand primary, adjacent hues are offset by ≥120°, and warning red always goes last, used only for negative series.

### 2.4 Aesthetic calibration principles (important)

**Calibrating from the source file ≠ the final answer.** The lesson from the fusionbank case: after faithfully reproducing the measured colors from the source file (Tailwind 600/700 steps), multiple colors on the same screen looked like a "rainbow platter" clashing with each other. The fix:

1. Find a **same-brand, known-good** palette as a reference (e.g. other production documents of the brand / other skills of the same brand)
2. Degrade shape colors one step in saturation overall (2151D1→2F6BFF, 4338CA→7B61FF)
3. Add a **teal complement** outside the primary color family (2BC4B3) for breathing room
4. **Leave the text color ladder untouched** — it does not participate in the "clashing", and it is the most reliable, highest-frequency part of the source file

The judgment criterion is plain: after rasterizing, look at the pie chart, icon grid, and color card pages side by side — if it "hurts the eyes", it is wrong.

## 3. Fonts and font sizes

- **Fonts**: in Chinese-language decks use Microsoft YaHei uniformly (stable glyphs across platforms), falling back to Inter/Arial for English. Avoid the brand's obscure fonts — if the recipient's machine lacks them, everything drifts out of shape.
- **The font size ladder is pinned**, every level has a clear purpose. fusionbank example: cover main title 40 / section big numbers 54-72 / page titles 22-24 / card titles 14-15 / body 11-12 / footnote labels 9-10 / closing-page large text 72.
- **Font size vs. container joint validation**: scenarios where "a small container holds text" — number blocks, icon containers — must be measured. fusionbank once had a 0.36in-wide container with 14pt text that could not fit "01" and wrapped it. Rule: **font size in pt ÷ 72 ≤ container side length in in × 0.8**; if it fails, reduce the font size or enlarge the container.

## 4. Layout language: one motif governs everything

### 4.1 Visual motif

Every brand template needs a **single motif carried throughout**; it determines page recognizability:

| | fusionbank | tencent |
|---|---|---|
| Motif | 0.12in brand-orange vertical bar on the left (same source as the header on every page) | dark-blue diagonal-cut block at top right (~20% width) |
| Container language | circular icon containers + tinted cards | square icon containers + right-angle cards (rectRadius ≤ 0.08) |
| Decoration discipline | the vertical bar + an orange-red gradient line, twice; nothing else | the diagonal cut is the only decoration; all decorative bars/lines are forbidden |

Motif discipline matters more than the motif itself: **repeat exactly one decoration language across the deck**; mixing multiple motifs turns the design cheap instantly.

### 4.2 Sandwich structure

```
Cover (brand background image / large dark stage)
  ├─ Content pages (white background + motif anchor + componentized content)
  └─ Section dividers (optional: light textured background to break the rhythm)
Closing page (same base as content pages + motif closure + Thanks)
```

A closing page background consistent with the content pages (white background + motif vertical bar) is more cohesive than "a different background image" — the opening and closing echo each other through the motif, not through assets.

### 4.3 Page grid

- Canvas `LAYOUT_WIDE` (13.33 × 7.5 in); do **not** use LAYOUT_16x9 (10×5.63 — every component coordinate would need recomputing)
- Universal content-area margins: 0.5-0.72in left/right, title band ~1.3in tall, content area y 1.5-7.0
- **Symmetry arithmetic**: in two-column layouts, compute `x0 = (13.33 − total width) / 2` before placing the left column (tencent once had asymmetric margins of 0.5 vs 0.93); for elements spanning columns (comparison arrows), align the center with the **gap center** `(left column right edge + right column left edge) / 2` and the **content-area vertical center** — never eyeball it.

### 4.4 Slide type system

Base slide types (the 18 shared by both cases): `cover / agenda / section / content / two_column / three_column / data / chart / kpi / timeline / team / comparison / quote / image_text / full_image / diagram / poster / closing`, plus component-extension types `color_grid / icon_grid / step_flow` (composable into content blocks). `image_text`/`full_image`/`diagram`/`poster` are registered in all 9 templates; `diagram` solves declarative topology (layers/pipeline/flow) with per-template `DIAGRAM` tokens, and `poster` composes engine chrome (band/footer) with fraction-based regions.

Registering a new slide type requires **three synchronized registrations**: the `gen_ppt.js RENDERERS` map + `meta.json supported_slide_types` + `validate_template.py KNOWN_SLIDE_TYPES` — miss one and it silently falls back or reports false errors.

## 5. Component library design

### 5.1 Layering

```
Atomic components: bullets / paragraph / kpi / callout / table / chart
Card components: cardGrid (tinted background + top bar) / colorSwatchGrid (palette)
Container components: iconGrid (icon + text) / stepFlow (steps + arrows)
```

### 5.2 Design principles

- **Data-driven**: components consume JSON arrays and adapt to the grid by item count (cols parameter); the same component serves 2-8 items
- **Color selection by key**: items pick a CARD_SCHEMES key via the `scheme` field; writing bare hex inside items is forbidden — the sample JSON stays in sync when the palette upgrades
- **luminance-based smart text color**: text on color blocks adapts by brightness (>150 gets black text, otherwise white); essential for the color card component
- **Components and docs stay in sync**: the data-driven color card component must be maintained together with the spec.md color table, otherwise "new colors in code, old colors in docs" drift appears

### 5.3 Icon system

- **Character set**: Unicode geometric symbols `✓ ★ ◆ ● ▲ ■ ✚ ⊕ ⊙ ※ ◇ §` — built into Microsoft YaHei, renders identically across platforms
- **No emoji**: font differences across systems turn them black-and-white or into boxes
- **Containerized**: put characters into brand containers (fusionbank: circular, 0.5in tinted background / tencent: square + four colors). A bare character is just a character; only inside a container is it an icon

## 6. Chart design

- Use pptxgenjs **native charts** (addChart); pasted images are forbidden
- Support `bar` (including horizontal via barDir) / `line` (dot markers + smoothing) / `pie` / `doughnut` (holeSize 55%)
- Layout: one chart full-width / `charts: [...]` two charts side by side at half width
- Axes and legend: axis labels 9pt, gridlines use theme.line color, legend shown only for pie charts or multi-series
- Series colors come from CHART_COLORS (§2.3); multi-series ≤6, beyond that switch to faceting

## 7. Sample system: samples as documentation

Each template keeps two samples, each with its own job:

| Sample | Positioning | Content |
|---|---|---|
| `sample-content.json` | **Spec showcase** (default) | Faithfully reproduces the brand source file's structure and page count, or showcases the template spec page by page (color system / layout system pages), so users understand the spec just by looking at the sample |
| `sample-content-gallery.json` | **Style gallery quick-reference booklet** | Covers all supported_slide_types + icon grid + step flow + component combination pages + chart pages (bar/line/pie-doughnut), one booklet for quick reference |

The page-number references inside the gallery ("P04-14" in agenda/KPI/timeline) are **self-referential data**: adding or removing pages requires syncing the whole booklet, otherwise it lies.

## 8. QA chain

```
node --check gen_ppt.js                          # syntax
python scripts/validate_template.py templates/x  # structure (P0/P1/P2)
node scripts/render_template.js --template x \
  --content examples/sample-content.json --out out.pptx
soffice --headless --convert-to pdf out.pptx     # LibreOffice
pypdfium2 rasterize key pages → eyeball review    # visual
```

**Must-see pages for visual spot checks**: cover (motif), color card page (palette accuracy), chart page (series colors), comparison page (arrow centering), icon page (container rendering), closing page (motif closure). Rendering without errors ≠ good-looking; rasterizing and looking at the images is the only source of truth.

## 9. Dual case design decision comparison

| Dimension | fusionbank | tencent | Takeaway |
|---|---|---|---|
| Brand DNA source | shape-by-shape measurement of "VB数字人分享.pptx" | official spec of "腾讯模版.pptx" | Both start from source files; calibration depth depends on how standardized the source is |
| Primary color strategy | orange F7931E + colorful accents (lively finance) | dominant blue 0052D9 (restrained tech) | The number of primary colors follows the brand's temperament; both 1 and 2+3 are valid |
| Shape color calibration | measured then aesthetically upgraded (reduced saturation + teal complement) | measured then fine-tuned (muted 97A4AD) | Faithful reproduction is the starting point, not the destination |
| Visual motif | orange vertical bar throughout | diagonal-cut color block | A motif must be "reproducible on every page + low cost" |
| Container language | circles + tinted cards | squares + right-angle cards | Container shapes match the motif's geometric language |
| Cover/closing page | original background-image cover + white-background Thanks closing page | diagonal-cut dark-blue cover + isomorphic closing page | Opening/closing may echo differently, as long as the motif stays consistent |
| Icons | circular containers + geometric characters | square containers + geometric characters | The character set is universal; containers are branded |

## 10. Pitfall list

1. **All three registrations are mandatory**: forgetting `meta.json` / `validate_template.py` for a new slide type causes false errors or silent fallbacks
2. **Font size in small containers**: for number blocks / numbered blocks, compute whether the text fits before rendering — do not discover the wrap after rendering
3. **Typos like `valAxisLabelFontFace: 0`** are invalid syntax — always run `node --check` after writing
4. **Field names are not shared across templates**: one template feeds `three_column` with `columns` and another with `items`; `section` uses `subtitle`, not `desc` — read spec.md before writing samples
5. **Guard against accidental deletions in large Edit operations**: the signature line of `function bulletList(...)` was once deleted by accident; a syntax check after editing catches this
6. **Comparison arrow centering is arithmetic, not eyeballing**: align to gap center × content-area vertical center, plus a 2pt white outline to separate it from the card background
7. **Palette upgrades sync the whole chain**: theme → CARD_SCHEMES → CHART_COLORS → spec.md → sample color card JSON; miss one of the five places and you get "new code, old docs"
8. **Compute width before swapping closing-page large text**: changing "END" at 96pt to the 6-character "Thanks" requires reducing the font size (72pt) + widening the text box
