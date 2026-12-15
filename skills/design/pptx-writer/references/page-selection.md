# Page selection — from content shape to template page

A template's pages are a library, not a skeleton. A template page is used only when the content of that page already has the shape the page is built for. Colors, fonts, and the page chrome always come from the template; what this file decides is which page carries which content.

## 1. Choose page by page

1. From the source material, list the deck's pages. For each page write one line: the point it makes and the shape of its material (argument, parallel points, figures, a series, an ordered sequence, a relationship between parts, a comparison, a table, an image).
2. Look the shape up in §2. Use that template page only when the template implements it (§5) and the material fits its capacity (§3).
3. When no page matches, use a `content` page built from the blocks that fit the material, or split the page by sub-topic.

- Never add, drop, merge, or rewrite content to make it fit a page — not to fill a page's slots, and not to make the deck more varied. Use as many slots as the material has; an empty slot stays empty.
- Layout variety is a result of varied content, not a target. A deck whose material is all argument is all `content` pages.
- An outline or page plan the user supplies overrides everything in this file.

## 2. Content shape → page

| Shape of the material on this page | Page to use | Do not use it when… |
|---|---|---|
| A system or process made of parts, with flows or layers between them | `diagram` (`layers` / `pipeline` / `flow`) | the links are steps in a line of reasoning, not parts of a system — keep it as prose or bullets |
| One to four headline figures the reader must see at a glance | `data` (default family: figure row) · `kpi` (brand family: large-number cards) | the source has no figures, or they are too many for one row — never promote ordinary numbers into figures to fill the row; many figures → table or chart |
| A series of values over periods or categories (trend, distribution) | `chart` (brand family) · `data` or `two_column` with a `chart` | there is only a single value per item |
| Two options compared across the same attributes | `comparison` (brand family) · `two_column` (default family) · `data` table | there are more than two sides → `three_column` or a card grid |
| A table the reader looks values up in | `data` with `headers` + `rows` (brand family). The default family has no table page: use `two_column`, or `content` cards with one card per row | the rows do not fit one page — split by attribute group |
| Steps in a fixed order (dates, plan phases, milestones) | `timeline` | the items are parallel points with no order — including practices tagged with lifecycle stages (开发之初 / 上线之后): those are parallel recommendations, not events in a sequence |
| Parallel points of equal weight | `content` with cards · `three_column` (brand family) | — |
| An explanation or an argument | `content` (`text`, `bullets`, paragraphs) | — |
| A screenshot or photo that carries part of the message | `image_text` (image + explanation) · `full_image` (the image is the message) | there is no usable image — never add a placeholder image to occupy a page |
| A dense one-page summary meant to be read or printed as a whole | `poster` | the material divides naturally into pages — separate pages read better |
| People the reader should know | `team` (brand family) | — |
| A quotation that carries the page | `quote` (brand family) | the source contains no quotation — never write one |

## 3. Capacity

The numbers below are what both engines render in full. A page that receives more loses the extra items; the renderer then prints a `page capacity` warning naming the slide — fix it by splitting the page or choosing another page type, never by leaving it.

| Page | Holds |
|---|---|
| `diagram` | 1–20 nodes |
| `data` figure row | 4 figures (`default/pitch`: 3) |
| `two_column` right-hand figure list | 3 figures |
| `kpi` | 4 cards |
| `team` | 4 members |
| `timeline` | 5 steps |
| `three_column` | 3 columns |
| `comparison` | 2 sides, about 4 items per side |
| `agenda` | about 6 items — more parts than that should be merged into fewer parts |
| `content` cards | 2–4 cards; 6 is the limit before the cards become too small to read |
| `poster` | 6 regions; inside one region: 4 `kpi` items, 6 `bullets`, 240 characters of `text` or `callout`, 4 `pipeline` nodes |

## 4. Structural pages

Structural pages serve the deck's structure; they are not pages every deck must have.

| Page | Use it when | Leave it out when |
|---|---|---|
| `cover` | every new deck's first page | adding pages to an existing deck, or the user asks for content pages only |
| `agenda` | the deck runs to roughly ten pages or more and has at least three real parts | the deck is short, or it covers one topic |
| `section` | it precedes a part that has two or more content pages | the part is a single page, or the deck has no real parts |
| `closing` | the deck is presented to an audience, or the user or brand convention calls for one | the deck is read rather than presented and nothing follows it |

Keep agenda pages plus section pages together fewer than the content pages: when structure outweighs content, the skeleton has been copied from a sample, not drawn from the material.

## 5. Pages by template family

The templates form two families. A `type` with the same name means different things in each, so check the family of the chosen template.

| Page type | Default family — `default/executive`, `default/pitch`, `default/report`, `default/minimal` | Brand family — `fusionbank`, `tencent`, `consulting`, `creative`, `dark-tech` |
|---|---|---|
| `cover`, `section`, `closing`, `image_text`, `full_image`, `diagram`, `poster` | all four templates | all five templates |
| `content` | `bullets`, or plain blocks `{header, text}` drawn as cards | typed blocks: `paragraph`, `bullets`, `kpi`, `callout`, `card_grid`, `step_flow`, `icon_grid`, `color_grid` |
| `two_column` | all four templates | all five templates; each side is `{title, scheme, text \| bullets}` |
| `data` | all four templates: `kpis[]` (figure row) with an optional `chart` | a table: `headers[]` + `rows[][]`, optional `col_x`, `col_w`, `aligns`, `row_h` |
| `agenda` | `executive`, `pitch`, `report` | all five templates: `items[]` of `{name, desc}` |
| `comparison` | `pitch`, `report` | all five templates |
| `timeline` | `executive` only: `steps[]` of `{date, title, desc}` | all five templates: `items[]` of `{time, label, desc}` |
| `three_column`, `kpi`, `chart`, `team`, `quote` | not implemented | all five templates |

- **Default family** field tables: `references/content-schema.md`.
- **Brand family** field syntax: the page's entry in the chosen template's `examples/sample-content-gallery.json`, which that template's own generator renders. Content pages in this family also accept `source` (footnote) and `conclusion` (bottom bar).
- **HTML engine** (html-pptx-writer): one engine renders every template and takes object forms only — `kpi.items[]` of `{value, label, change}`, `team.members[]` of `{name, role}`, `three_column.columns[]` of `{title, items}` or `{title, text}`, `timeline` steps of `{date, title, desc}`. The tuple forms used by some galleries (every gallery's `three_column.items`; the fusionbank gallery's `kpi.items` and `team.members`) render empty in HTML.
- A `type` the chosen template does not implement renders as a plain `content` page and triggers a render warning — choose an implemented page or restructure the content instead.

When a template gains or changes a page type, update §3 and §5 together with it.
