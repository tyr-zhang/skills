# Startup Pitch Template Spec

Fundraising pitch / product launch. Character: confident, high-contrast, big numbers telling the growth story.

## 1. Design Principles

- Near-black 111827 as the base; vibrant orange FF6B35 reserved only for what matters most: title keywords, KPI numbers, CTA
- Big numbers first: core data at 44-60pt so the audience sees the growth curve within 3 seconds
- Numbered circles are the motif: reused across agenda, blocks cards, and comparison-page badges
- Left alignment as the default (left-aligned = momentum); titles may break the rule

## 2. Color System

| Role | Hex | Usage |
|------|-----|------|
| Primary / dark background | `111827` | Cover/closing background, titles, big KPI numbers |
| Accent (orange) | `FF6B35` | Cover headline, numbered circles, deltas, VS circle, CTA |
| Body text | `1F2937` | Content page body |
| Text on dark | `FFFFFF` / secondary `9CA3AF` | Dark-page text |
| Secondary text | `6B7280` | Captions, labels |
| Card base A | `FFF1EA` (orange tint) | blocks cards, comparison left card |
| Card base B | `F3F4F6` (gray) | comparison right card, ghost elements |
| Gridlines | `E5E7EB` | Chart grid |

## 3. Fonts and Sizes

- Titles: Arial Bold — cover 40pt, page titles 26pt, section pages 32pt
- KPI numbers: Arial Bold 44-60pt
- Body: Calibri 14-15pt; captions 11pt

## 4. Layout

- Canvas `LAYOUT_16x9`, page margin 0.5"
- **Cover**: near-black full-bleed; orange bold headline, left-aligned; white 16pt subtitle; gray author/date kicker
- **Agenda**: orange numbered circles + bold topics (narrative-style titles, e.g. "Three things we'll cover today")
- **Section**: large orange numbered circle (0.55") + 32pt title
- **Content**: blocks = orange-tint rounded cards + small black numbered circle + bold header
- **Two-column**: bullets left; chart / two 44pt orange big-number KPIs right
- **Data**: up to 3 oversized numbers in a row (60pt) + orange deltas + optional chart
- **Comparison**: left/right tint cards (left orange tint / right gray) + center orange VS circle
- **Closing**: near-black full-bleed + white headline + orange contact (CTA)
- **Image + text (`image_text`)**: 50/50 split of the content area — image on `side` (default right), text/bullets on the other half; caption under the image; cover/contain fit; no text → full-width image. Coordinates: image box x0.5 (side left) / x5.175 (default right), y1.5, w4.325, h = 3.5 − caption reserve (0.3) − conclusion reserve (0.45); page title as on content pages (Arial h2 primary)
- **Full image (`full_image`)**: full-bleed image page: image 0,0,10,5.625 at cover/contain (contain letterboxes on near-black 111827); optional white overlay title/caption/Source on a bottom scrim (html gradient / stacked translucent bands, y≈2.36 / y≈4.05); no header, footer, or page number on this page

## 5. Charts

Native `addChart`: primary color FF6B35; line weight 3 with circle symbols size 7 (growth curves should have presence); doughnut in four colors FF6B35/111827/9CA3AF/F59E0B; single series, no legend; showValue on.

## 6. Don'ts

- Decorative bars, title underlines, full-width headers/footers
- Default blue; low contrast; centered body text
- "Core numbers" smaller than 30pt (pitch numbers must be big)
- Screenshot charts

## 7. Samples

- `examples/sample-content-gallery.json` includes image_text and full_image pages using assets/sample-photo.png (resolved relative to the examples JSON).
