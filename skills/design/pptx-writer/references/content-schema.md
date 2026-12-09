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

### team / quote / kpi / three_column
Reserved slide types. When a template does not implement them, they all fall back to the `content` layout — when generating content JSON, prefer the types declared in the template's `meta.json → supported_slide_types`.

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
- Any unknown `type` falls back to `content`, without raising an error
- The `change` field means "period-over-period / year-over-year change text"; the sign (+/-) is included
