# content.json Data Model

The unified content interface between templates and generation code. All `gen_ppt.js` templates consume this structure; when building a deck for the user, first organize the source material into it.

## Top-level structure

```json
{
  "meta": {
    "title": "Required, the deck's main title",
    "subtitle": "Subtitle",
    "author": "Author / producing party",
    "date": "Date, e.g. 2026-09 or 2026-09-07",
    "footer": "Footer (e.g. Internal Material | Confidential)",
    "template": "Optional, force a specific template (e.g. default/executive)"
  },
  "slides": [ { "type": "cover", "...": "..." } ]
}
```

- `meta.title`: fallback title for the cover / document properties
- `slides`: a non-empty array; every item requires `type` (string)
- The first page is usually `type: "cover"`

## Slide type definitions

### cover — Cover
| Field | Type | Description |
|---|---|---|
| title | string | Main title (falls back to meta.title) |
| subtitle | string | Subtitle (falls back to meta.subtitle) |
| footer | string | Footer (falls back to meta.footer) |

### agenda — Agenda / table of contents
| Field | Type | Description |
|---|---|---|
| title | string | Page title (default "Agenda") |
| items | (string \| {title, desc?})[] | List of topics |

### section — Section divider
| Field | Type | Description |
|---|---|---|
| title | string | Section title |
| subtitle | string | Section subtitle |

Numbering is generated automatically by the template; do not pass it in.

### content — Content page
| Field | Type | Description |
|---|---|---|
| title | string | Page title |
| bullets | string[] | Bulleted list (either bullets or blocks) |
| blocks | {header, text}[] | Card/block grid (either blocks or bullets) |
| note | string | Footnote (small italic text) |

### two_column — Two columns
| Field | Type | Description |
|---|---|---|
| title | string | Page title |
| left | {bullets?[], text?} | Left column |
| right | {bullets?[], chart?, kpis?[]} | Right column (one of three; priority chart > kpis > bullets) |

### image_text — Image + text
| Field | Type | Description |
|---|---|---|
| title | string | Page title |
| kicker | string | Optional small-caps line above the title |
| side | "right" \| "left" | Which half holds the image (default "right") |
| text | string | Paragraph column (optional; text and/or bullets) |
| bullets | string[] | Bullet column (optional) |
| image | image object \| string | Required; a plain string is shorthand for `{"src": "..."}` |
| conclusion | string | Optional accent strip (same convention as content pages) |
| source | string | Optional source note |

Layout: 50/50 split of the content area (same column math as `two_column`). If neither `text` nor `bullets` is present, the image expands to the full content width.

### full_image — Full-bleed image page
| Field | Type | Description |
|---|---|---|
| image | image object \| string | Required |
| title | string | Optional overlay title (white, on the scrim) |
| caption | string | Optional overlay caption |
| source | string | Optional source line |

When any of `title`/`caption`/`source` is present, both engines automatically draw a bottom scrim (html: gradient; pptx: stacked translucent bands). No overlay text → a pure photo page with no chrome.

### image object (shared by image_text / full_image)
| Field | Type | Description |
|---|---|---|
| src | string | Required. Accepted in order: (a) a `data:image/...;base64,...` URI (passed through), (b) an absolute path, (c) a path relative to the content JSON's directory (fall back to cwd) |
| fit | "cover" \| "contain" | Default "cover" (fill + crop); "contain" letterboxes on the slide background |
| caption | string | Optional. image_text: small muted line under the image; full_image: overlay line on the scrim |

A missing or unreadable `src` never fails the deck: both engines render a muted placeholder box, keep all text, and print a console warning.

### diagram — Declarative diagram page (layers / pipeline / flow)
| Field | Type | Description |
|---|---|---|
| title | string | Page title |
| kicker | string | Optional small-caps line above the title |
| layout | "layers" \| "pipeline" \| "flow" | Required; solver selection. Unknown value → warn + `"pipeline"` |
| nodes | node[] | Required, 1–20 |
| edges | edge[] | Optional; endpoints must reference declared node ids |
| source | string | Optional source note |

The topology is declarative; geometry comes from a deterministic layout solver (identical math in both engines). Malformed input never throws — every defect degrades with a `console.warn`:

| Defect | Behavior |
|---|---|
| invalid / >2 `lane` in layers | warn + `0` / clamp to 2 |
| duplicate node `id` | warn + keep first occurrence |
| unknown `from`/`to`, self-edge | warn + drop that edge |
| unknown `kind` | warn + `"default"` |
| cycle in `flow` | warn + linearize: leftover nodes appended after the last computed level |
| `decision` with >2 outgoing edges | warn + all exits centered |

**node object**
| Field | Type | Description |
|---|---|---|
| id | string | Required; unique; referenced by edges. Locator, not display copy |
| label | string | Required; display copy, rendered inside the node |
| lane | int | `layers`: band index 0–2, top to bottom (default 0). `pipeline`: 0 = main chain (default), 1 = bypass row above. `flow`: ignored — levels are computed |
| kind | "default" \| "store" \| "external" \| "decision" | Default "default". `store` renders as a cylinder, `external` gray/dashed, `decision` a diamond |

**edge object**
| Field | Type | Description |
|---|---|---|
| from / to | string | Required node ids |
| label | string | Optional; display copy |
| style | "solid" \| "dashed" | Default "solid". Pipeline edges touching a bypass node default to "dashed" (explicit "solid" honored) |

Layout notes: `layers` = tinted lane bands, nodes evenly spaced per band, edges connect facing ports. `pipeline` = horizontal main chain with labeled edges (labels above the node row), bypass nodes on an upper row, cross-slot edges U-route below. `flow` = levels from longest-path over declared edges, same-level nodes stack vertically, edges route as elbows; `decision` diamonds spread their (≤2) branches across rows.

### poster — Single-page free-canvas composition
| Field | Type | Description |
|---|---|---|
| title | string | Required; white title in the header band |
| subtitle | string | Optional; inside the band under the title |
| meta | string | Optional; top-right meta line inside the band |
| footer | string | Optional strip text at the bottom (falls back to deck meta.footer) |
| regions | region[] | 1–6; boxes carved out of the free canvas |

Engine chrome (not authorable): header band = top 16% of the canvas (template primary fill, contrast title/subtitle, accent divider); footer strip = bottom 5% (ghost fill, muted text). `region.x/y/w/h` are **fractions of the full canvas** (both layouts are 16:9, so fractions are portable); out-of-range or band/footer-invading values are clamped with a warn. Region content that exceeds its box is shrunk one font step, then trimmed (deterministic in both engines).

**region.block** — one of six mini-blocks:
| type | Fields |
|---|---|
| kpi | items: [value, label, scheme?][] ≤ 4 — row of value+label cards |
| bullets | items: string[] ≤ 6 |
| text | text: string |
| callout | text, scheme? — accent-tinted banner |
| pipeline | nodes[], edges[] — same node/edge objects as `diagram`, ≤ 4 nodes, solved inside the region box |
| image | image object — identical contract to image_text |

### data — Data page
| Field | Type | Description |
|---|---|---|
| title | string | Page title |
| kpis | {label, value, change?}[] | ≤4 KPIs; value is the display string (e.g. "¥128.6亿"); change is the growth text (e.g. "+12.4%") |
| chart | chart object | Optional, placed below the KPIs |

### comparison — Comparison page
| Field | Type | Description |
|---|---|---|
| title | string | Page title |
| left / right | {title, items[]} | Left/right comparison cards |

### timeline — Timeline
| Field | Type | Description |
|---|---|---|
| title | string | Page title |
| steps | {title, desc?, date?}[] | ≤5 steps, laid out horizontally |

### closing — Closing page
| Field | Type | Description |
|---|---|---|
| title | string | Default "Thank You" |
| contact | string | Contact information |
| footer | string | Footer |

### team / quote / kpi / three_column / chart
Implemented by the brand-family templates only (`fusionbank`, `tencent`, `consulting`, `creative`, `dark-tech`); in the default family they fall back to `content`. Their fields follow the brand-family shapes, not the tables above — see "Template dialects" below. `image_text` and `full_image` are implemented by all 9 templates.

## Template dialects

The field tables above describe the **default family** (`default/executive`, `default/pitch`, `default/report`, `default/minimal`). The **brand family** (`fusionbank`, `tencent`, `consulting`, `creative`, `dark-tech`) implements 18 page types and uses different field shapes under some of the same type names:

| Type | Default family | Brand family |
|---|---|---|
| `content` | `bullets`, or plain blocks `{header, text}` | typed blocks: `paragraph`, `bullets`, `kpi`, `callout`, `card_grid`, `step_flow`, `icon_grid`, `color_grid` |
| `data` | `kpis[]` figure row + optional `chart` | a table: `headers[]` + `rows[][]` |
| `timeline` | `steps[]` of `{date, title, desc}` | `items[]` of `{time, label, desc}` |
| `agenda.items` | strings or `{title, desc}` | `{name, desc, page}` |

The field shapes each engine accepts, which page fits which content, and how much content each page holds are in `references/page-selection.md`.

## chart object

```json
{
  "type": "bar | line | doughnut",
  "labels": ["Q1", "Q2", "Q3"],
  "values": [52, 58, 61],
  "title": "Optional, series name"
}
```

Only a single series is supported. For multi-series needs, the model hand-writes a pptxgenjs script (native addChart with multiple data groups).

## Conventions

- Colors never go into content — visuals are entirely determined by the template theme (guarantees brand consistency)
- Text fields are final display copy; templates do not rewrite copy
- `image.src` is a locator (data URI or path), resolved against the content JSON's directory at render time; `caption` is display copy
- Any unknown `type` falls back to `content`, without raising an error; the renderer prints a warning naming the slide
- The `change` field means "period-over-period / year-over-year change text"; the sign (+/-) is included
