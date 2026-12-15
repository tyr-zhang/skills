# Template Authoring Guide

The complete specification for adding brand/scenario templates. Goal: **drop in a directory + metadata without touching core logic**.

## 1. Directory conventions

```
templates/<group>/<id>/          # brand templates may sit at the root level as <id>/; scenario templates go under default/<id>/
├── meta.json                    # strongly recommended — discovery and matching depend on it
├── spec.md                      # pick one of the two (writing both is recommended)
├── gen_ppt.js                   # pick one of the two (writing both is recommended)
├── assets/                      # optional: logo, icons
└── examples/                    # recommended: sample content + output
    └── sample-content.json
```

**spec.md or gen_ppt.js alone makes a template usable; writing both is best**: spec is the human-readable spec (with only a spec, the model writes code on the spot per the spec — slower but flexible); gen_ppt.js is the executable implementation (fast, stable). When maintaining, keep the spec authoritative; gen can be regenerated from the spec by the model.

## 2. Full meta.json Schema

| Field | Required | Type | Description |
|---|---|---|---|
| id | ✅ | string | Template id, **must match the directory name** |
| name | ✅ | string | Display name |
| version | ✅ | semver | Breaking changes (fewer slide types, major color-system overhaul) bump major |
| description | ✅ | string | One sentence on the intended use case (written for humans) |
| tags | ✅ | string[] | Matching keywords: scenario (pitch/report/executive), style (dark/light/minimal), domain |
| industry | Recommended | string[] | `finance/healthcare/education/tech/retail/energy/manufacturing/government` |
| mood | Recommended | string[] | `professional/trustworthy/modern/energetic/calm/visionary/analytical` |
| color_scheme | Recommended | object | All **bare 6-digit hex (no #)**; keys listed below |
| typography | Recommended | object | `heading/body` (safe fonts) + `size_h1/h2/body` |
| layout | Recommended | string | `LAYOUT_16x9` |
| supported_slide_types | Recommended | string[] | Slide types this template implements (see content-schema.md) |
| priority | Recommended | 0-100 | Recommendation weight, used for tie-breaking; built-in default templates are 50-70 |
| author / updated | Recommended | string | Maintainer / ISO date (feeds the recency score) |

Common color_scheme keys: `primary`, `secondary`, `accent`, `background_dark`, `background_light`, `text_primary`, `text_on_dark`, `text_secondary`, `text_on_dark_muted`, `surface`, `tint`, `ghost`, `gridline`. The theme object inside gen_ppt.js should match it.

## 3. gen_ppt.js contract

```js
const pptxgen = require("pptxgenjs");

function createPresentation(content, options = {}) {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_16x9";
  // 1. Generate pages from content.slides one by one; unknown types fall back to the content layout
  // 2. All colors/fonts come from the theme constants; scattered hardcoded values are forbidden
  // 3. options.output overrides the output path
  return pres.writeFile({ fileName: options.output || "output.pptx" })
    .then(() => options.output || "output.pptx");
}

module.exports = { createPresentation, theme, layouts };
```

Hard requirements (validate_template.py checks these):

1. Must export `createPresentation(content, options)`, returning Promise\<output path\>
2. Must have `module.exports`
3. Obey every entry in SKILL.md's "pptxgenjs pitfalls" (no # in colors, no reused option objects, breakLine, native charts, etc.)
4. `options` supports overriding the output path; color overrides are optional
5. Follow the implementation structure of `templates/default/*`: theme constants → utility functions → one builder per slide type → createPresentation dispatches

## 4. spec.md structure (six sections)

```markdown
# <Template name> Template Spec
One-sentence positioning + temperament description.
## 1. Design principles      3-5 items, including primary-color weight allocation and the visual motif
## 2. Color system      Table: Role | Hex | Usage (every color has a clearly stated purpose)
## 3. Fonts and sizes    Safe fonts first; every size level pinned down
## 4. Layout        One block per slide type: coordinates, dimensions, element positions
## 5. Charts          chartColors, gridlines, legend rules
## 6. Forbidden items        Negative checklist (no color bars/underlines/default blue/overflow/screenshot charts)
```

## 5. New template checklist

1. `mkdir templates/<group>/<id>/`
2. Write `meta.json` (required fields complete, id = directory name, bare 6-digit hex colors)
3. Write `spec.md` (six sections) **and/or** `gen_ppt.js` (obeying the contract)
4. `examples/sample-content.json` covers all of the template's supported_slide_types
5. `python scripts/validate_template.py templates/<id>` → 0 P0s
6. `node scripts/render_template.js --template <id> --content examples/sample-content.json --out /tmp/test.pptx`
7. Run the full QA: markitdown for placeholders → office/validate.py → convert to images for visual inspection
8. (Optional) `python scripts/select_template.py "description of this template's target scenario"` to confirm it ranks first
9. Record the template's pages in `references/page-selection.md` (§3 capacities, §5 pages by template family) — in this skill and in html-pptx-writer, whose copy is identical

## 6. Versioning and compatibility

- semver: bug fixes patch; new slide types/fields minor; fewer slide types or a major color overhaul major (note breaking changes in the description)
- Old templates are never deleted; they are de-weighted via `priority`
- Merge conflicts with upstream anthropics/skills can only occur in SKILL.md — templates and the new scripts are fully independent of the core scripts

## 7. Quality gates (P0/P1/P2)

Decks generated by any template must pass:

- **P0**: the file passes validate.py; no leftover placeholders; no text overflow; charts are native
- **P1**: no overlapping elements; contrast passes; consistent card spacing; color values match the meta declaration
- **P2**: the visual motif runs through the whole deck; layouts vary; ample whitespace
