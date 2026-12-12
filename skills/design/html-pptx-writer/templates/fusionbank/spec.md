# FusionBank VB Template Design Spec

> Unified brand PPT template for FusionBank, based on the `fusionbank-pptx` production module (validated on a 24-page deck) plus high-frequency colors measured from VB数字人分享.pptx (2026.04).

## 1. Design Principles

- **Professional, trustworthy, modern financial character** — predominantly white background with restrained orange/red/yellow/purple/green seven-color accents
- **Unified motif** — the orange vertical bar beside titles sits at the top-left of every content page (0.4cm wide × 0.5in tall) as the visual anchor
- **Sandwich structure** — the cover uses the original background image (with logo + four-color concentric arcs), while the middle content pages and the closing page stay all-white with breathing room (the closing page carries the brand-orange vertical bar)
- **Data-driven cards** — complex content is organized with seven-color tinted cards; color meaning is de-emphasized but visual hierarchy is strong

## 2. Color System

> Base color values were calibrated against VB数字人分享.pptx (2026.04); the 2026.09 aesthetic upgrade stepped graphic colors down one notch in saturation from Tailwind 600/700 and added a teal complement, aligning the palette with the production-verified `fusionbank_pptx.py` (24-page draft).

| Role | Hex | Usage |
|---|---|---|
| **Primary Orange** | `#F7931E` | Orange vertical bar, CTA, section-divider large numeral logo, accents |
| **Accent Orange** | `#FF6B00` | Emphasized headings / selling-point titles (high-frequency emphasis color in the original file) |
| **NAVY** | `#1F2937` | Card/panel titles, table headers (dark gray-blue) |
| **Auxiliary Orange** | `#FF8C00` / `#F58220` | Same-hue transitions, secondary accent (pill labels / in-text emphasis) |
| **Brand Blue** | `#2F6BFF` | Emphasized data / blue cards (electric blue, desaturated) |
| **Brand Purple** | `#7B61FF` | Emphasized data / purple cards (blue-violet, avoids clashing with blue) |
| **Teal** | `#2BC4B3` | Third color for line/pie charts, complement for four-color groups (new) |
| **Brand Green** | `#4CA86F` | Positive markers / green cards (mid green, ink-leaning) |
| **Brand Red** | `#E63E31` | Warnings / red cards / END gradient line finish |
| **Brand Yellow** | `#FFC23C` | Highlights / yellow cards / pill labels (true yellow, without amber's orange cast) |
| **Text Primary** | `#374151` | Body text (gray-700 in the original file, most frequent) |
| **Text Secondary** | `#4B5563` | Subtitles, sources, captions (gray-600 in the original file) |
| **Text Muted** | `#6B7280` | Footnotes, labels (gray-500 in the original file) |
| **White** | `#FFFFFF` | Main background of content pages |
| **Grid Background** | `#F3F4F6` | Section-divider / closing-page texture base (gray-100 in the original file) |
| **Hairline** | `#E5E7EB` | Table row dividers, card borders, dashed frames (gray-200) |

**Tinted card backgrounds** (with top_bar=True: light fill + top brand-color bar) — backgrounds aligned with the production-verified version, overall desaturated:

| Scheme key | Card bg | Top bar | Notes |
|---|---|---|---|
| `orange` | `#FFF2E0` | `#F7931E` | Primary orange tint |
| `blue` | `#E8EEFA` | `#2F6BFF` | Blue tint |
| `purple` | `#EEE8FA` | `#7B61FF` | Purple tint |
| `green` | `#EAF5EC` | `#4CA86F` | Green tint |
| `red` | `#FEEAE5` | `#E63E31` | Red tint |
| `yellow` | `#FFF6DB` | `#FFC23C` | Yellow tint |
| `cream` | `#FFFAF0` | `#1F2937` | Warm cream white (production cream family) |
| `teal` | `#E0F4F1` | `#2BC4B3` | Teal (new, spare) |
| `deepOrange` | `#FFE8D6` | `#FF6B00` | Deep orange (spare) |
| `deepBlue` | `#DCE5FF` | `#2F6BFF` | Deep blue tint (spare) |

**Chart palette** (bar/line/pie series rotation order): `F7931E → 2F6BFF → 7B61FF → 2BC4B3 → 4CA86F → FFC23C → E63E31` (orange-blue-purple-teal-green-yellow-red, fully aligned with the new palette)

## 3. Fonts and Sizes

| Usage | Font | Size | Weight |
|---|---|---|---|
| Cover main title | Microsoft YaHei | 42pt | Bold |
| Cover subtitle | Microsoft YaHei | 20pt | Regular |
| Section divider numeral | Microsoft YaHei | 110pt | Bold (orange) |
| Section divider title | Microsoft YaHei | 32pt | Bold |
| Content page title | Microsoft YaHei | 22pt | Bold (NAVY) |
| Card title | Microsoft YaHei | 18pt | SemiBold |
| Body text | Microsoft YaHei | 14pt | Regular |
| Small text | Microsoft YaHei | 11pt | Regular |
| Table header | Microsoft YaHei | 12pt | Bold (white text) |
| Table body | Microsoft YaHei | 11pt | Regular |
| Thanks large text | Microsoft YaHei | 72pt | Regular (black, overridable via `def.text`) |

**Latin fallback**: `Inter` / `Arial` (fallback when Microsoft YaHei is unavailable on macOS).

## 4. Layout System

### 4.1 Cover (cover)

- Background: original `cover_bg.png` (logo + four-color concentric arcs, full canvas)
- Main title: upper-left-center, x 0.6 / y 1.85, w 9.5, **42pt NAVY Bold**
- Subtitle: directly below the main title, **20pt NAVY Regular**
- Date/version: 0.3in below the subtitle, **14pt gray #6B7280**
- Bottom tagline (optional): y 4.5, **12pt orange**
- The bottom-left logo area is part of the background image; do not overlay additional text

### 4.2 Agenda (agenda)

- Background: white
- Top: orange vertical bar + NAVY title "目录 / Contents"
- Content: 5-7 vertical rows, each row = orange numbered circle (0.6 × 0.6in, 24pt NAVY Bold numeral) + chapter name (18pt NAVY Bold) + description (11pt gray) + right-aligned page range (11pt orange)
- Row height 0.7in, left indent x 0.8, right boundary x 12.5

### 4.3 Section divider (section)

- Background: light gray grid `#F3F4F6` (simulated with a dense `#FFFFFF` 1px grid + 0.5pt `#E5E7EB` lines)
- Left: orange large numeral 110pt Bold (`01`/`02`/...), x 0.6 / y 1.5
- Right of the numeral: title 32pt NAVY Bold, subtitle 16pt gray
- Bottom right: optional small icon card (4×4in rounded rectangle + centered icon placeholder)
- Below: orange-to-red gradient thin line (3pt wide × 0.5in long)

### 4.4 Content pages (content / two_column / three_column / data / chart / kpi / timeline / team / comparison / quote)

**Unified header**:
- Background: white `#FFFFFF`
- Orange vertical bar: x 0.4 / y 0.36 / w 0.08 / h 0.5, color `#F7931E`
- Title: x 0.62 / y 0.36 / w 8.5 / h 0.5, **22pt NAVY Bold**
- Top right: FusionBank logo (orange ring + text), x 11.5 / y 0.4
- Bottom right: page number `NN / total`, 11pt gray (shown on content pages only)

**Content area** (y 1.1–6.1):
- Safe margins: left x 0.5, right x 12.8
- Cards: corner radius 0.1in, tinted background fill + 0.5pt hairline border `#E5E7EB` + top 0.05in color bar
- Icon container: 0.5in-diameter circle, light orange fill `#FFF7ED` + embedded icon placeholder

**Bottom band of the content area** (y 6.2–6.75):
- `conclusion_bar` (optional): 0.05in corner radius, light green fill + left 0.05in green bar + 14pt NAVY Bold text

**Footer** (y 7.05):
- Left: `Source: <source>` 9pt gray
- Center: optional company page number

### 4.5 Closing (closing)

- Background: **white (matches content pages)** + 0.12in brand-orange vertical bar on the left running the full height (echoing content-page headers)
- Centered "Thanks" large text: 72pt NAVY Regular, horizontally centered (overridable via `def.text`)
- Subtitle (optional): 0.5in below END, **14pt gray**
- Bottom: orange-to-red gradient thin line (3pt wide × 1.2in long, horizontally centered)

### 4.6 Image pages (image_text / full_image)

- `image_text`: 50/50 split of the content area — image on `side` (default right), text/bullets on the other half; caption under the image; cover/contain fit; no text → full-width image. Coordinates: image box x0.5 (side left) / x6.865 (default right), y1.1, w5.965, h = 5.0 − caption reserve (0.34) − conclusion reserve (0.55); unified header (orange vertical bar + NAVY title + logo + page number) still applies
- `full_image`: full-bleed image page: image 0,0,13.33,7.5 at cover/contain (contain letterboxes on NAVY 1F2937, the `background_dark` color); optional white overlay title/caption/Source on a bottom scrim (html gradient / stacked translucent bands, y3.15 / y5.4); no header, footer, or page number on this page

### 4.7 Diagram page (diagram)

- Declarative topology (`nodes` + `edges`) run through a deterministic solver — no hand-positioned shapes. Three layouts: `layers` (nodes grouped into horizontal tinted lane bands — E8EEFA / FFF2E0 / EAF5EC, the CARD_SCHEMES blue/orange/green card backgrounds), `pipeline` (labeled horizontal main flow with an optional bypass row above; bypass edges dashed by default), `flow` (longest-path levels left→right; decision diamonds route exits above/below, other skip edges elbow around the stack)
- Node kinds: `default` (white fill + NAVY 1F2937 border) / `store` (cylinder, cream FFFAF0 fill + primary orange F7931E border) / `external` (dashed 4B5563 outline, no fill) / `decision` (diamond, orange tint FFF2E0 fill + accent orange FF6B00 border); edges 6B7280 at 1.25pt, solid or dashed, italic labels
- Unified header (orange vertical bar + NAVY title + logo + page number) still applies; the solver box spans the full content area x0.5 / y1.1 → x12.8 / y6.1 (Source renders inside the header's footer-left)

### 4.8 Poster page (poster)

- Engine chrome only: header band over the top 16% of the canvas (primary orange F7931E) with h1 title in body ink 374151 (dark ink on the light orange band — white fails contrast) + optional subtitle + right-aligned meta also in body ink; 0.06in accent orange FF6B00 divider strip under the band; footer strip over the bottom 5% (grid gray F3F4F6, secondary text). No content header, no page number
- Content = up to 6 regions positioned as canvas fractions (x/y/w/h × 13.33 × 7.5), clamped into the safe margins and the free area between band and footer. Region blocks: `kpi` (≤4 panel cards) / `bullets` (≤6) / `text` (≤240 chars) / `callout` (accent tint + left accent bar) / `pipeline` (≤4 nodes via the pipeline solver) / `image` (fit + caption)

## 5. Component Library

| Component | Usage | Key parameters |
|---|---|---|
| `card_grid` | Feature card grid | items: `[(title, description, scheme key)]`, cols: 1-3 |
| `kpi_row` | KPI strip row | items: `[(value, label)]` |
| `styled_table` | Standard table | headers, rows, col_x, col_w, aligns, accents |
| `step_flow` | Horizontal step flow | items: `[(step name, description, scheme key)]` |
| `two_column_compare` | Two-column comparison | left: `{title, items, scheme}`, right: `{title, items, scheme}` |
| `three_column_cards` | Three-column cards | items × 3 |
| `team_grid` | Team member grid | members: `[(name, role, description)]` |
| `timeline_horizontal` | Horizontal timeline | items: `[(time, title, description)]` |
| `quote_block` | Large left-side quote | quote, author |
| `conclusion_bar` | Conclusion bar | text, scheme |
| `color_grid` | Color swatch grid (for color-system pages) | items: `[{label, color, hex}]`, cols: 3-7 |
| `icon_grid` | Icon grid (circular containers + Unicode geometric glyphs) | items: `[{icon, label, desc, scheme}]`, cols: 2-4 |
| `image` | Content image (image_text/full_image) | src: data-URI or path relative to content JSON; fit cover/contain; caption; scrim on overlay text; no colors from content |
| `diagram/poster region blocks` | kpi · bullets · text · callout · pipeline · image | solver-driven geometry, theme tokens only |

## 6. Prohibitions

- Do not use Office default blue/orange (`#4472C4`/`#ED7D31`) — use `#2151D1` / `#F7931E` instead
- No more than 3 accent colors at once
- No text overflowing card boundaries
- No emoji in place of brand icons
- No extra decoration on content-page backgrounds (keep pure white)
- No default Office large-numeral styling on section dividers
- Icon glyphs are limited to the Unicode geometric set (✓ ★ ◆ ● ▲ ■ ✚ ⊕ ⊙ ※ ◇ §); emoji are forbidden to ensure consistent cross-platform rendering

## 7. Samples

- `examples/sample-content.json` (default): a 14-page "template spec showcase" — cover / agenda / 3 sections (layout system / color system / charts & components) / 8 content pages / closing remarks / closing page.
- `examples/sample-content-gallery.json` (**page-style Gallery**): a 25-page "all layouts × charts × icons × components" quick-reference booklet. Covers two-column / three-column / data / **charts (bar/line/pie + doughnut)** / KPI / timeline / team / comparison / quote — 9 content layouts + an 8-item circular icon grid + a 4-step step flow + a card-grid × KPI × conclusion-bar combo page. **Comparison arrow is centered**: the badge circle center aligns with the two-column gap center 6.65 and the content-area vertical center 3.55, plus a 2pt white outline separating it from the card backgrounds. The gallery includes image_text and full_image pages using assets/sample-photo.png (resolved relative to the examples JSON), plus diagram (layers/pipeline/flow) and poster pages.

## 8. Relationship to the Original Skill

- Reuses the original `cover_bg.png` cover background from `fusionbank-pptx` (logo + four-color concentric arcs); `end_bg.png` is deprecated (the closing page is now white)
- Colors were initially calibrated shape-by-shape against VB数字人分享.pptx (text colors follow the Tailwind gray ramp 374151/4B5563/6B7280); after the 2026.09 aesthetic upgrade, graphic colors align with the production-verified `fusionbank_pptx.py` (2F6BFF/7B61FF/2BC4B3/4CA86F/FFC23C + primary orange F7931E), with card tints FFF2E0/E8EEFA/EEE8FA/EAF5EC/FEEAE5/FFF6DB/FFFAF0
- Complex layouts (background images, tinted cards, seven colors) are re-implemented with PptxGenJS `addImage` / `addShape`
- A single brand template takes priority over generic templates such as `default/executive`
