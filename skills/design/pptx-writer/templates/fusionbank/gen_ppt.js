/**
 * FusionBank VB template — PptxGenJS implementation
 *
 * Visual signature:
 *   - Cover/closing pages: original background images (cover_bg.png / end_bg.png, with logo + four-color concentric arcs)
 *   - Section dividers: light gray grid background + orange-red large numeral at 110pt
 *   - Content pages: white background + orange vertical bar + NAVY title + tinted cards (seven colors) + NAVY-header zebra tables
 *   - Color values taken directly from the fusionbank_pptx.py module exports (production-verified)
 *
 * Entry point: createPresentation(content, options)
 *   - content: pptx-writer standard content JSON (see references/content-schema.md)
 *   - options.output: output file path
 *
 * Assets: assets/cover_bg.png, assets/end_bg.png (from the original fusionbank-pptx)
 */

"use strict";

const path = require("path");
const fs = require("fs");
const pptxgen = require("pptxgenjs");

const ASSET_DIR = path.join(__dirname, "assets");
const COVER_BG = path.join(ASSET_DIR, "cover_bg.png");
const END_BG = path.join(ASSET_DIR, "end_bg.png");

/* ============================================================
 * Theme — fully aligned with meta.json / spec.md
 * ============================================================ */
const theme = {
  colors: {
    primary: "F7931E",      // Primary orange (cover arcs / section numerals / main graphic color)
    primaryDeep: "FF6B00",  // Accent orange (emphasis headings / selling-point titles)
    secondary: "1F2937",    // NAVY dark gray-blue (card / panel titles)
    blue: "2F6BFF",         // Brand blue (graphic accent · production-verified value)
    teal: "2BC4B3",         // Teal (graphic complement · third color in line/pie charts)
    purple: "7B61FF",       // Blue-violet (graphic accent)
    green: "4CA86F",        // Brand green (positive marker)
    red: "E63E31",          // Brand red (warning accent)
    yellow: "FFC23C",       // Brand yellow (pills/labels · true yellow, avoiding amber's orange-yellow cast)
    text: "374151",         // Primary body color (gray-700)
    textSub: "4B5563",      // Secondary text (gray-600)
    textMuted: "6B7280",    // Muted text/labels (gray-500)
    line: "E5E7EB",         // Dividers (gray-200)
    bg: "FFFFFF",
    bgGrid: "F3F4F6",       // Panel / divider-page background (gray-100)
  },
  fonts: {
    heading: "Microsoft YaHei",
    body: "Microsoft YaHei",
    number: "Microsoft YaHei",
    latin: "Inter",
  },
  sizes: {
    h1: 42,
    h2: 28,
    title: 22,
    cardTitle: 18,
    body: 14,
    caption: 11,
    sectionNum: 110,
    end: 72,
  },
  // Safe zones (inches; 16:9 canvas 13.33 × 7.5)
  safe: {
    xLeft: 0.5,
    xRight: 12.8,
    contentYTop: 1.1,
    contentYBottom: 6.1,
    conclusionY: 6.2,
    footerY: 7.05,
  },
};

/* ============================================================
 * CARD_SCHEMES — seven-color tinted card schemes
 * ============================================================ */
const CARD_SCHEMES = {
  // Tinted card backgrounds aligned with production fusionbank_pptx.py (softer, lower saturation)
  orange: { bg: "FFF2E0", bar: "F7931E" },
  blue:   { bg: "E8EEFA", bar: "2F6BFF" },
  purple: { bg: "EEE8FA", bar: "7B61FF" },
  green:  { bg: "EAF5EC", bar: "4CA86F" },
  red:    { bg: "FEEAE5", bar: "E63E31" },
  yellow: { bg: "FFF6DB", bar: "FFC23C" },
  cream:  { bg: "FFFAF0", bar: "1F2937" },  // Warm cream white (production cream family)
  // Extra teal / deep orange / deep blue schemes held as spares
  teal:   { bg: "E0F4F1", bar: "2BC4B3" },
  deepOrange: { bg: "FFE8D6", bar: "FF6B00" },
  deepBlue:   { bg: "DCE5FF", bar: "2F6BFF" },
};

const c = theme.colors;

/* ============================================================
 * Base drawing helpers
 * ============================================================ */

/** White background for content pages. Slides default to white; re-apply explicitly when needed. */
function drawBg(slide) {
  slide.background = { color: c.bg };
}

/** Section divider / closing page: light gray grid background (F7F8FA + light-line grid) */
function drawGridBg(slide) {
  slide.background = { color: c.bgGrid };
  // 14 horizontal + 24 vertical lines simulating the grid
  const stepX = 13.33 / 24;
  const stepY = 7.5 / 14;
  for (let i = 1; i < 24; i++) {
    slide.addShape("line", {
      x: i * stepX, y: 0, w: 0, h: 7.5,
      line: { color: c.line, width: 0.25 },
    });
  }
  for (let j = 1; j < 14; j++) {
    slide.addShape("line", {
      x: 0, y: j * stepY, w: 13.33, h: 0,
      line: { color: c.line, width: 0.25 },
    });
  }
}

/** Common content-page header: orange vertical bar + NAVY title + FusionBank logo top-right + page number bottom-right */
function drawContentHeader(slide, { title, pageNo, total, source }) {
  // Orange vertical bar
  slide.addShape("rect", {
    x: 0.4, y: 0.36, w: 0.08, h: 0.5,
    fill: { color: c.primary }, line: { type: "none" },
  });
  // Title
  slide.addText(title || "", {
    x: 0.62, y: 0.3, w: 9.8, h: 0.65,
    fontSize: theme.sizes.title, fontFace: theme.fonts.heading,
    color: c.text, bold: true, align: "left", valign: "middle",
  });
  // FusionBank logo top-right (orange ring + text)
  drawFusionBankLogo(slide, 11.4, 0.4, { size: 0.36, withText: true });
  // Page number bottom-right
  if (pageNo != null) {
    const pageText = total
      ? `${String(pageNo).padStart(2, "0")} / ${String(total).padStart(2, "0")}`
      : `${pageNo}`;
    slide.addText(pageText, {
      x: 11.5, y: 7.05, w: 1.3, h: 0.3,
      fontSize: theme.sizes.caption, fontFace: theme.fonts.body,
      color: c.textMuted, align: "right",
    });
  }
  // Thin divider at the bottom (optional; clarifies the content area)
  slide.addShape("line", {
    x: 0.4, y: 1.05, w: 12.53, h: 0,
    line: { color: c.line, width: 0.5 },
  });
  // Source attribution (bottom-left)
  if (source) {
    slide.addText(`Source: ${source}`, {
      x: 0.4, y: 7.05, w: 8.0, h: 0.3,
      fontSize: 9, fontFace: theme.fonts.body,
      color: c.textMuted, italic: true, align: "left",
    });
  }
}

/** FusionBank brand logo: orange ring + text */
function drawFusionBankLogo(slide, x, y, opts = {}) {
  const size = opts.size || 0.36;
  const withText = opts.withText !== false;
  // Orange ring (ellipse with hollow fill: white fill, orange outline)
  slide.addShape("ellipse", {
    x, y, w: size, h: size,
    fill: { color: c.bg },
    line: { color: c.primary, width: size * 0.18 },
  });
  // Inner small solid orange dot
  slide.addShape("ellipse", {
    x: x + size * 0.36, y: y + size * 0.36, w: size * 0.28, h: size * 0.28,
    fill: { color: c.primary }, line: { type: "none" },
  });
  if (withText) {
    slide.addText("FusionBank", {
      x: x + size + 0.1, y, w: 1.8, h: size,
      fontSize: size * 32, fontFace: theme.fonts.heading,
      color: c.text, bold: true, align: "left", valign: "middle",
    });
  }
}

/** Conclusion bar: rounded light background + left color bar + text */
function drawConclusionBar(slide, text, opts = {}) {
  const y = opts.y || theme.safe.conclusionY;
  const scheme = CARD_SCHEMES[opts.scheme || "green"];
  slide.addShape("roundRect", {
    x: 0.5, y, w: 12.3, h: 0.55,
    fill: { color: scheme.bg },
    line: { color: c.line, width: 0.5 },
    rectRadius: 0.05,
  });
  slide.addShape("rect", {
    x: 0.5, y, w: 0.08, h: 0.55,
    fill: { color: scheme.bar }, line: { type: "none" },
  });
  slide.addText(text, {
    x: 0.75, y, w: 12.0, h: 0.55,
    fontSize: theme.sizes.body, fontFace: theme.fonts.heading,
    color: c.text, bold: true, align: "left", valign: "middle",
  });
}

/** Numbered circle + text (used on section dividers / agenda) */
function drawNumberCircle(slide, x, y, num, opts = {}) {
  const d = opts.d || 0.6;
  slide.addShape("ellipse", {
    x, y, w: d, h: d,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addText(String(num), {
    x, y, w: d, h: d,
    fontSize: d * 36, fontFace: theme.fonts.heading,
    color: c.bg, bold: true, align: "center", valign: "middle",
  });
}

/** Rounded icon container (for small left-side icons) */
function drawIconCircle(slide, cx, cy, d, schemeKey = "orange", iconChar = "") {
  const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.orange;
  const x = cx - d / 2;
  const y = cy - d / 2;
  slide.addShape("ellipse", {
    x, y, w: d, h: d,
    fill: { color: scheme.bg }, line: { color: scheme.bar, width: 0.75 },
  });
  if (iconChar) {
    slide.addText(iconChar, {
      x, y, w: d, h: d,
      fontSize: d * 28, fontFace: theme.fonts.heading,
      color: scheme.bar, bold: true, align: "center", valign: "middle",
    });
  }
}

/* ============================================================
 * Shared components
 * ============================================================ */

/** card_grid — tinted card grid */
function cardGrid(slide, items, opts = {}) {
  const cols = opts.cols || Math.min(items.length, 3);
  const rows = Math.ceil(items.length / cols);
  const marginX = 0.4;
  const totalW = 12.5;
  const gap = 0.15;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = opts.cardH || 1.6;
  const y0 = opts.y || 1.3;
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = marginX + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const [title, desc, schemeKey = "orange"] = it;
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.orange;
    // Card background
    slide.addShape("roundRect", {
      x, y, w: cardW, h: cardH,
      fill: { color: scheme.bg },
      line: { color: c.line, width: 0.5 },
      rectRadius: 0.08,
    });
    // Top color bar
    slide.addShape("rect", {
      x, y, w: cardW, h: 0.05,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    // Title
    slide.addText(title, {
      x: x + 0.2, y: y + 0.18, w: cardW - 0.4, h: 0.45,
      fontSize: theme.sizes.cardTitle, fontFace: theme.fonts.heading,
      color: c.text, bold: true, align: "left", valign: "top",
    });
    // Description
    slide.addText(desc, {
      x: x + 0.2, y: y + 0.68, w: cardW - 0.4, h: cardH - 0.78,
      fontSize: theme.sizes.body, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
  });
}

/** kpi_row — KPI strip row */
function kpiRow(slide, items, opts = {}) {
  const y = opts.y || 6.3;
  const x0 = 0.4;
  const totalW = 12.5;
  const gap = 0.1;
  const cellW = (totalW - gap * (items.length - 1)) / items.length;
  items.forEach((it, i) => {
    const [val, label, schemeKey = "blue"] = it;
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.blue;
    const x = x0 + i * (cellW + gap);
    slide.addShape("roundRect", {
      x, y, w: cellW, h: 0.6,
      fill: { color: scheme.bg },
      line: { color: scheme.bar, width: 0.5 },
      rectRadius: 0.04,
    });
    slide.addText(
      [
        { text: val, options: { fontSize: 16, bold: true, color: scheme.bar, fontFace: theme.fonts.heading } },
        { text: "  " + label, options: { fontSize: 11, color: c.text, fontFace: theme.fonts.body } },
      ],
      {
        x: x + 0.15, y, w: cellW - 0.3, h: 0.6,
        align: "left", valign: "middle",
      }
    );
  });
}

/** colorSwatchGrid — color swatch display grid (color-system pages)
 *  items: [{ label, cmyk, rgb, hex, color (main fill), bg (card background; renders a top color bar when given together with color) }]
 *  Plain swatches pass color only; tinted card schemes pass bg + color. Text color auto-switches black/white by luminance. */
function colorSwatchGrid(slide, items, opts = {}) {
  const cols = opts.cols || Math.min(items.length, 5);
  const marginX = 0.5;
  const totalW = 12.3;
  const gap = 0.15;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = opts.cardH || 1.4;
  const y0 = opts.y || 1.3;
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = marginX + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const mainFill = (it.bg || it.color || "FFFFFF").replace("#", "");
    // Swatch background
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: mainFill },
      line: { color: c.line, width: 0.5 },
    });
    // Card scheme: top bar color strip (when bg + color are both given)
    if (it.bg && it.color) {
      slide.addShape("rect", {
        x, y, w: cardW, h: 0.18,
        fill: { color: it.color.replace("#", "") }, line: { type: "none" },
      });
    }
    // Text color auto-switches black/white by luminance
    const lum =
      0.299 * parseInt(mainFill.slice(0, 2), 16) +
      0.587 * parseInt(mainFill.slice(2, 4), 16) +
      0.114 * parseInt(mainFill.slice(4, 6), 16);
    const textColor = lum > 150 ? c.text : c.bg;
    const subColor = lum > 150 ? c.textSub : "F3F4F6";
    const hasBar = !!(it.bg && it.color);
    slide.addText(
      [
        { text: it.label || "", options: { fontSize: 11, bold: true, color: textColor, breakLine: true } },
        { text: it.cmyk ? it.cmyk + "\n" : "", options: { fontSize: 8.5, color: subColor } },
        { text: (it.rgb || "") + "\n", options: { fontSize: 8.5, color: subColor } },
        { text: it.hex || "", options: { fontSize: 11, bold: true, color: textColor } },
      ],
      {
        x: x + 0.15, y: y + (hasBar ? 0.28 : 0.12), w: cardW - 0.3, h: cardH - (hasBar ? 0.36 : 0.2),
        align: "left", valign: "top", fontFace: theme.fonts.body,
      }
    );
  });
}

/** icon_grid — icon grid (circular icon containers + labels + descriptions) */
function iconGrid(slide, items, opts = {}) {
  const cols = opts.cols || 4;
  const totalW = 12.5;
  const marginX = 0.4;
  const gap = 0.15;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = opts.cardH || 1.7;
  const y0 = opts.y || 1.3;
  const defaultSchemes = ["orange", "blue", "purple", "green", "red", "yellow", "cream"];
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = marginX + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const schemeKey = it.scheme || defaultSchemes[i % defaultSchemes.length];
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.orange;
    // Card background (white, thin-bordered rounded card)
    slide.addShape("roundRect", {
      x, y, w: cardW, h: cardH,
      fill: { color: c.bg },
      line: { color: c.line, width: 0.5 },
      rectRadius: 0.08,
    });
    // Icon circle (left, vertically centered)
    drawIconCircle(slide, x + 0.55, y + cardH / 2, 0.72, schemeKey, it.icon || "");
    // Label
    slide.addText(it.label || "", {
      x: x + 1.05, y: y + 0.22, w: cardW - 1.2, h: 0.4,
      fontSize: theme.sizes.cardTitle, fontFace: theme.fonts.heading,
      color: c.text, bold: true, align: "left", valign: "top",
    });
    // Description
    slide.addText(it.desc || "", {
      x: x + 1.05, y: y + 0.62, w: cardW - 1.2, h: cardH - 0.75,
      fontSize: 10.5, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
  });
}

/** styled_table — NAVY header + zebra stripes + left color bars */
function styledTable(slide, def, opts = {}) {
  const y0 = opts.y || 1.3;
  const x0 = opts.x0 || 0.5;
  const totalW = opts.totalW || 12.3;
  const headers = def.headers || [];
  const rows = def.rows || [];
  const colX = def.col_x || (() => {
    const cw = totalW / headers.length;
    return headers.map((_, i) => x0 + i * cw);
  })();
  const colW = def.col_w || headers.map((_, i) =>
    i < headers.length - 1 ? colX[i + 1] - colX[i] : x0 + totalW - colX[i]
  );
  const aligns = def.aligns || headers.map(() => "L");
  const accents = def.accents || rows.map(() => c.primary);
  const rowH = def.row_h || 0.55;
  const headerH = 0.45;
  // Header
  slide.addShape("rect", {
    x: x0, y: y0, w: totalW, h: headerH,
    fill: { color: c.text }, line: { type: "none" },
  });
  headers.forEach((h, i) => {
    slide.addText(String(h), {
      x: colX[i] + 0.15, y: y0, w: colW[i] - 0.3, h: headerH,
      fontSize: 12, fontFace: theme.fonts.heading, bold: true,
      color: c.bg, align: aligns[i] || "L", valign: "middle",
    });
  });
  // Data rows
  rows.forEach((row, ri) => {
    const ry = y0 + headerH + ri * rowH;
    // Zebra stripe
    if (ri % 2 === 1) {
      slide.addShape("rect", {
        x: x0, y: ry, w: totalW, h: rowH,
        fill: { color: c.bgGrid }, line: { type: "none" },
      });
    }
    // Left color bar
    slide.addShape("rect", {
      x: x0, y: ry, w: 0.06, h: rowH,
      fill: { color: accents[ri] || c.primary }, line: { type: "none" },
    });
    // Row divider
    slide.addShape("line", {
      x: x0, y: ry + rowH, w: totalW, h: 0,
      line: { color: c.line, width: 0.5 },
    });
    // Cells
    row.forEach((cell, ci) => {
      const cellSpec = typeof cell === "object" && cell !== null ? cell : { text: cell };
      const text = cellSpec.text || "";
      const textOpts = cellSpec.options || {};
      slide.addText(String(text), {
        x: colX[ci] + 0.15, y: ry, w: colW[ci] - 0.3, h: rowH,
        fontSize: textOpts.size || 11,
        fontFace: textOpts.font || theme.fonts.body,
        color: textOpts.color || c.text,
        bold: !!textOpts.bold,
        align: aligns[ci] || "L", valign: "middle",
      });
    });
  });
  // Divider under the header
  slide.addShape("line", {
    x: x0, y: y0 + headerH, w: totalW, h: 0,
    line: { color: c.text, width: 0.75 },
  });
}

/** step_flow — horizontal step flow */
function stepFlow(slide, items, opts = {}) {
  const y = opts.y || 2.5;
  const x0 = 0.4;
  const totalW = 12.5;
  const n = items.length;
  const gap = 0.12;
  const cellW = (totalW - gap * (n - 1)) / n;
  items.forEach((it, i) => {
    let label, desc, schemeKey;
    if (it.length === 3) {
      [label, desc, schemeKey = "blue"] = it;
    } else {
      label = String(i + 1).padStart(2, "0");
      desc = it[0];
      schemeKey = it[1] || "blue";
    }
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.blue;
    const x = x0 + i * (cellW + gap);
    // Step card
    slide.addShape("roundRect", {
      x, y, w: cellW, h: 1.1,
      fill: { color: c.bg },
      line: { color: scheme.bar, width: 1 },
      rectRadius: 0.05,
    });
    // Small step-number circle
    drawNumberCircle(slide, x + 0.2, y + 0.2, i + 1, { d: 0.36 });
    // Title
    slide.addText(label, {
      x: x + 0.6, y: y + 0.15, w: cellW - 0.7, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: scheme.bar, align: "left", valign: "middle",
    });
    // Description
    slide.addText(desc, {
      x: x + 0.15, y: y + 0.6, w: cellW - 0.3, h: 0.45,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
    // Arrow
    if (i < n - 1) {
      const ax = x + cellW + 0.02;
      slide.addText(">", {
        x: ax, y, w: gap + 0.06, h: 1.1,
        fontSize: 18, fontFace: theme.fonts.heading, bold: true,
        color: c.textMuted, align: "center", valign: "middle",
      });
    }
  });
}

/** bullet list — generic bulleted list (multi-paragraph strings joined with \n plus a global bullet, ensuring each paragraph wraps onto its own line) */
function bulletList(slide, x, y, w, h, items, opts = {}) {
  // Pull per-item color/bold config (simplified: all items currently share one color and font size; extend if per-item colors are ever needed)
  const lines = items.map((t) => {
    const spec = typeof t === "object" && t !== null ? t : { text: t };
    return spec.text;
  });
  slide.addText(lines.join("\n"), {
    x, y, w, h,
    fontSize: theme.sizes.body, fontFace: theme.fonts.body,
    color: c.text, align: "left", valign: "top",
    paraSpaceAfter: 6,
    bullet: { code: "25CF" },
  });
}

/* ============================================================
 * Content image loading (image_text / full_image)
 * ============================================================ */

let CONTENT_DIR = null; // set by createPresentation; base for content-relative image paths

const IMAGE_MIME = { png: "png", jpg: "jpeg", jpeg: "jpeg", gif: "gif", webp: "webp", bmp: "bmp" };

/**
 * Read PNG/JPEG pixel dimensions from a Buffer. PptxGenJS does not measure image
 * files itself (its sizing crop math uses the w/h we pass to addImage), so the
 * natural dimensions are required for a correct cover crop.
 */
function readImageSize(buf) {
  if (!buf || buf.length < 24) return null;
  // PNG: 8-byte signature + IHDR chunk; width at bytes 16..19, height 20..23 (big-endian)
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  }
  // JPEG: scan marker segments for SOF0/SOF1/SOF2; height at +5, width at +7
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let off = 2;
    while (off + 9 < buf.length) {
      if (buf[off] !== 0xff) { off += 1; continue; }
      const marker = buf[off + 1];
      if (marker === 0xff || (marker >= 0xd0 && marker <= 0xd9) || marker === 0x01) { off += 2; continue; }
      const len = buf.readUInt16BE(off + 2);
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return { w: buf.readUInt16BE(off + 7), h: buf.readUInt16BE(off + 5) };
      }
      off += 2 + len;
    }
  }
  return null;
}

/**
 * Resolve a content image src to a loadable descriptor, or null with a warning.
 * Accepted forms, in order: (a) data:image/...;base64,... URI, (b) absolute path,
 * (c) path relative to the content JSON's directory (fall back to cwd).
 */
function loadImageAsset(src) {
  if (!src) return null;
  const s = String(src).trim();
  const m = s.match(/^data:image\/([a-z0-9.+-]+);base64,(.*)$/i);
  if (m) {
    const buf = Buffer.from(m[2], "base64");
    const size = readImageSize(buf);
    if (!size) console.warn("gen_ppt: cannot read image dimensions from data URI; falling back to stretch");
    return {
      data: `${m[1].toLowerCase()};base64,${m[2]}`,
      wIn: size ? size.w / 96 : null,
      hIn: size ? size.h / 96 : null,
    };
  }
  const dirs = [];
  if (CONTENT_DIR) dirs.push(CONTENT_DIR);
  dirs.push(process.cwd());
  for (const dir of dirs) {
    const p = path.resolve(dir, s);
    if (fs.existsSync(p)) {
      const size = readImageSize(fs.readFileSync(p));
      if (!size) console.warn(`gen_ppt: cannot read image dimensions: ${p}; falling back to stretch`);
      return { path: p, wIn: size ? size.w / 96 : null, hIn: size ? size.h / 96 : null };
    }
  }
  console.warn(`gen_ppt: image not found: ${src}`);
  return null;
}

/**
 * Place an image in a box with cover/contain fit. PptxGenJS sizing crops against
 * the w/h passed to addImage, so those MUST be the image's natural dimensions
 * (at 96 dpi) while sizing carries the display box — otherwise "cover" degrades
 * to a plain stretch.
 */
function addImageFit(pres, slide, img, box) {
  if (!img) return false;
  const defn = { x: box.x, y: box.y };
  if (img.data) defn.data = img.data;
  else defn.path = img.path;
  if (img.wIn && img.hIn && box.w > 0 && box.h > 0) {
    defn.w = img.wIn;
    defn.h = img.hIn;
    defn.sizing = { type: box.fit === "contain" ? "contain" : "cover", x: box.x, y: box.y, w: box.w, h: box.h };
  } else {
    defn.w = box.w;
    defn.h = box.h;
  }
  slide.addImage(defn);
  return true;
}

function imagePlaceholder(pres, slide, box, src) {
  slide.addShape("roundRect", {
    x: box.x, y: box.y, w: box.w, h: box.h, rectRadius: 0.06,
    fill: { color: "F8F9FA" }, // meta.json color_scheme.card_cream (surface equivalent)
    line: { color: c.line, width: 0.75 },
  });
  slide.addText("image unavailable: " + path.basename(String(src || "")), {
    x: box.x, y: box.y + box.h / 2 - 0.2, w: box.w, h: 0.4, margin: 0, align: "center",
    fontFace: theme.fonts.body, fontSize: theme.sizes.caption, italic: true, color: c.textSub,
  });
}

/* ============================================================
 * Layout renderer functions
 * ============================================================ */

/** 1. Cover */
function renderCover(pres, slide, def) {
  // Full-canvas background image
  slide.addImage({ path: COVER_BG, x: 0, y: 0, w: 13.33, h: 7.5 });
  // Main title
  slide.addText(def.title || "", {
    x: 0.6, y: 1.85, w: 9.5, h: 0.95,
    fontSize: theme.sizes.h1, fontFace: theme.fonts.heading,
    color: c.text, bold: true, align: "left", valign: "middle",
  });
  // Subtitle
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 0.6, y: 2.85, w: 9.5, h: 0.55,
      fontSize: 20, fontFace: theme.fonts.heading,
      color: c.text, align: "left", valign: "middle",
    });
  }
  // Date / version
  if (def.date_version || def.date) {
    slide.addText(def.date_version || def.date, {
      x: 0.6, y: 3.45, w: 9.5, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
  // Bottom tagline
  if (def.tagline) {
    slide.addText(def.tagline, {
      x: 0.6, y: 4.5, w: 9.5, h: 0.4,
      fontSize: 12, fontFace: theme.fonts.body, italic: true,
      color: c.primary, align: "left", valign: "middle",
    });
  }
}

/** 2. Agenda */
function renderAgenda(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title || "目录 / Contents",
    pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const items = def.items || [];
  const y0 = 1.4;
  const rowH = 0.65;
  items.forEach((it, i) => {
    let num, name, desc, pageRange;
    if (Array.isArray(it)) {
      [num, name, desc = "", pageRange = ""] = it;
    } else {
      num = it.num || String(i + 1).padStart(2, "0");
      name = it.name || it.title || "";
      desc = it.desc || it.description || "";
      pageRange = it.page || it.page_range || "";
    }
    const y = y0 + i * rowH;
    drawNumberCircle(slide, 0.7, y + 0.05, num, { d: 0.5 });
    slide.addText(name, {
      x: 1.4, y, w: 5.0, h: rowH,
      fontSize: 16, fontFace: theme.fonts.heading, bold: true,
      color: c.text, align: "left", valign: "middle",
    });
    slide.addText(desc, {
      x: 6.5, y, w: 4.5, h: rowH,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
    if (pageRange) {
      slide.addText(pageRange, {
        x: 11.0, y, w: 1.7, h: rowH,
        fontSize: 11, fontFace: theme.fonts.heading, bold: true,
        color: c.primary, align: "right", valign: "middle",
      });
    }
  });
}

/** 3. Section divider */
function renderSection(pres, slide, def) {
  drawGridBg(slide);
  // Large numeral
  slide.addText(def.num || "01", {
    x: 0.6, y: 1.5, w: 3.0, h: 2.5,
    fontSize: theme.sizes.sectionNum, fontFace: theme.fonts.number,
    color: c.primary, bold: true, align: "left", valign: "top",
  });
  // Title
  slide.addText(def.title || "", {
    x: 3.6, y: 2.4, w: 9.0, h: 0.8,
    fontSize: 32, fontFace: theme.fonts.heading, bold: true,
    color: c.text, align: "left", valign: "middle",
  });
  // Subtitle
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 3.6, y: 3.2, w: 9.0, h: 0.5,
      fontSize: 16, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
  // Orange-to-red gradient thin line
  slide.addShape("line", {
    x: 3.6, y: 4.0, w: 1.5, h: 0,
    line: { color: c.red, width: 3 },
  });
  slide.addShape("line", {
    x: 3.6, y: 4.0, w: 0.7, h: 0,
    line: { color: c.primary, width: 3 },
  });
  // Page number (optional)
  if (def.page_no != null) {
    const pageText = def.total
      ? `${String(def.page_no).padStart(2, "0")} / ${String(def.total).padStart(2, "0")}`
      : `${def.page_no}`;
    slide.addText(pageText, {
      x: 11.0, y: 7.05, w: 1.7, h: 0.3,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textMuted, align: "right",
    });
  }
  // Logo top-right
  drawFusionBankLogo(slide, 11.4, 0.4, { size: 0.36, withText: true });
}

/** 4. Generic content page (content) — accepts a blocks array */
function renderContent(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const blocks = def.blocks || [];
  let cursorY = 1.25;
  blocks.forEach((b) => {
    const blockH = b.h || 1.5;
    if (b.type === "bullets") {
      bulletList(slide, 0.5, cursorY, 12.3, blockH, b.items || []);
    } else if (b.type === "paragraph") {
      slide.addText(b.text || "", {
        x: 0.5, y: cursorY, w: 12.3, h: blockH,
        fontSize: theme.sizes.body, fontFace: theme.fonts.body,
        color: c.text, align: "left", valign: "top",
      });
    } else if (b.type === "kpi") {
      kpiRow(slide, b.items || [], { y: cursorY });
    } else if (b.type === "callout") {
      drawConclusionBar(slide, b.text || "", { y: cursorY, scheme: b.scheme || "green" });
    } else if (b.type === "card_grid") {
      cardGrid(slide, b.items || [], { y: cursorY, cardH: b.cardH || 1.6, cols: b.cols });
    } else if (b.type === "color_grid") {
      colorSwatchGrid(slide, b.items || [], { y: cursorY, cardH: b.cardH || 1.4, cols: b.cols });
    } else if (b.type === "icon_grid") {
      iconGrid(slide, b.items || [], { y: cursorY, cardH: b.cardH || 1.7, cols: b.cols });
    } else if (b.type === "step_flow") {
      stepFlow(slide, b.items || [], { y: cursorY });
    }
    cursorY += blockH + 0.2;
  });
  if (def.conclusion) {
    drawConclusionBar(slide, def.conclusion);
  }
}

/** 5. Two-column */
function renderTwoColumn(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const left = def.left || {};
  const right = def.right || {};
  const colW = 6.0;
  const colH = 4.6;
  const y = 1.25;
  [left, right].forEach((col, i) => {
    const x = 0.5 + i * (colW + 0.3);
    const schemeKey = col.scheme || (i === 0 ? "cream" : "orange");
    const scheme = CARD_SCHEMES[schemeKey];
    // Card background
    slide.addShape("roundRect", {
      x, y, w: colW, h: colH,
      fill: { color: scheme.bg },
      line: { color: c.line, width: 0.5 },
      rectRadius: 0.08,
    });
    // Top color bar
    slide.addShape("rect", {
      x, y, w: colW, h: 0.05,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    // Title
    if (col.title) {
      slide.addText(col.title, {
        x: x + 0.25, y: y + 0.2, w: colW - 0.5, h: 0.5,
        fontSize: 18, fontFace: theme.fonts.heading, bold: true,
        color: scheme.bar, align: "left", valign: "middle",
      });
    }
    // Content
    const innerY = y + 0.8;
    const innerH = colH - 0.9;
    if (col.bullets) {
      bulletList(slide, x + 0.25, innerY, colW - 0.5, innerH, col.bullets);
    } else if (col.items) {
      // Nested mini cards
      const itemH = innerH / col.items.length;
      col.items.forEach((it, j) => {
        const ity = innerY + j * itemH;
        slide.addText(
          typeof it === "string" ? it : it.text,
          {
            x: x + 0.25, y: ity, w: colW - 0.5, h: itemH,
            fontSize: 12, fontFace: theme.fonts.body,
            color: c.text, align: "left", valign: "top",
            bullet: { code: "25CF" },
          }
        );
      });
    } else if (col.text) {
      slide.addText(col.text, {
        x: x + 0.25, y: innerY, w: colW - 0.5, h: innerH,
        fontSize: theme.sizes.body, fontFace: theme.fonts.body,
        color: c.text, align: "left", valign: "top",
      });
    }
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 6. Three-column cards */
function renderThreeColumn(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  cardGrid(slide, def.items || [], { y: 1.3, cardH: def.cardH || 4.0, cols: Math.min((def.items || []).length, 3) });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 7. data — table */
function renderData(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  // Auto color pick: each row's first column determines that row's left color-bar color
  if (!def.accents && def.rows) {
    const schemeKeys = ["orange", "blue", "purple", "green", "red", "yellow"];
    def.accents = def.rows.map((_, i) => {
      const sk = schemeKeys[i % schemeKeys.length];
      return CARD_SCHEMES[sk].bar;
    });
  }
  styledTable(slide, def, { y: 1.3, x0: 0.5, totalW: 12.3 });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 8. kpi */
function renderKpi(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const items = def.items || [];
  if (items.length === 0) return;
  const cols = Math.min(items.length, 4);
  const rows = Math.ceil(items.length / cols);
  const totalW = 12.5;
  const gap = 0.15;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = def.cardH || (rows === 1 ? 4.4 : 2.0);
  const y0 = 1.4;
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = 0.5 + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const [value, label, change, schemeKey = "blue"] = Array.isArray(it) ? it : [it.value, it.label, it.change, it.scheme || "blue"];
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.blue;
    slide.addShape("roundRect", {
      x, y, w: cardW, h: cardH,
      fill: { color: scheme.bg },
      line: { color: scheme.bar, width: 0.75 },
      rectRadius: 0.08,
    });
    slide.addShape("rect", {
      x, y, w: cardW, h: 0.05,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    // Large value
    slide.addText(value, {
      x: x + 0.2, y: y + 0.4, w: cardW - 0.4, h: cardH * 0.45,
      fontSize: cardH * 11, fontFace: theme.fonts.number, bold: true,
      color: scheme.bar, align: "left", valign: "middle",
    });
    // Label
    slide.addText(label, {
      x: x + 0.2, y: y + cardH * 0.55, w: cardW - 0.4, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading,
      color: c.text, align: "left", valign: "top",
    });
    // Change
    if (change) {
      slide.addText(change, {
        x: x + 0.2, y: y + cardH - 0.5, w: cardW - 0.4, h: 0.35,
        fontSize: 11, fontFace: theme.fonts.body, italic: true,
        color: c.textSub, align: "left", valign: "top",
      });
    }
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 9. timeline — horizontal timeline */
function renderTimeline(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const items = def.items || [];
  if (items.length === 0) return;
  const yLine = 3.0;
  const x0 = 0.4;
  const totalW = 12.5;
  const gap = 0.15;
  const cellW = (totalW - gap * (items.length - 1)) / items.length;
  // Base line
  slide.addShape("line", {
    x: x0, y: yLine, w: totalW, h: 0,
    line: { color: c.line, width: 1.5 },
  });
  items.forEach((it, i) => {
    let time, label, desc, schemeKey;
    if (Array.isArray(it)) {
      [time, label, desc = "", schemeKey = "blue"] = it;
    } else {
      time = it.time || "";
      label = it.label || it.title || "";
      desc = it.desc || it.description || "";
      schemeKey = it.scheme || "blue";
    }
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.blue;
    const cx = x0 + i * (cellW + gap) + cellW / 2;
    // Node circle
    slide.addShape("ellipse", {
      x: cx - 0.18, y: yLine - 0.18, w: 0.36, h: 0.36,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    // Time (above)
    slide.addText(time, {
      x: cx - cellW / 2, y: yLine - 0.95, w: cellW, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: scheme.bar, align: "center", valign: "middle",
    });
    // Title (below)
    slide.addText(label, {
      x: cx - cellW / 2, y: yLine + 0.3, w: cellW, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: c.text, align: "center", valign: "middle",
    });
    // Description (further below)
    slide.addText(desc, {
      x: cx - cellW / 2, y: yLine + 0.75, w: cellW, h: 1.0,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textSub, align: "center", valign: "top",
    });
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 10. team — team members */
function renderTeam(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const members = def.members || [];
  if (members.length === 0) return;
  const cols = Math.min(members.length, 4);
  const rows = Math.ceil(members.length / cols);
  const totalW = 12.5;
  const gap = 0.15;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = def.cardH || (rows === 1 ? 4.2 : 2.0);
  const y0 = 1.35;
  members.forEach((m, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = 0.5 + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const [name, role, desc, schemeKey = "blue"] = Array.isArray(m) ? m : [m.name, m.role, m.desc, m.scheme || "blue"];
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.blue;
    // Card background
    slide.addShape("roundRect", {
      x, y, w: cardW, h: cardH,
      fill: { color: c.bg },
      line: { color: scheme.bar, width: 0.75 },
      rectRadius: 0.08,
    });
    // Avatar placeholder circle
    const avatarD = 0.9;
    const ax = x + cardW / 2 - avatarD / 2;
    const ay = y + 0.3;
    slide.addShape("ellipse", {
      x: ax, y: ay, w: avatarD, h: avatarD,
      fill: { color: scheme.bg },
      line: { color: scheme.bar, width: 1.5 },
    });
    // Avatar initial
    slide.addText((name || "?").charAt(0), {
      x: ax, y: ay, w: avatarD, h: avatarD,
      fontSize: avatarD * 32, fontFace: theme.fonts.heading, bold: true,
      color: scheme.bar, align: "center", valign: "middle",
    });
    // Name
    slide.addText(name, {
      x: x + 0.1, y: ay + avatarD + 0.15, w: cardW - 0.2, h: 0.4,
      fontSize: 16, fontFace: theme.fonts.heading, bold: true,
      color: c.text, align: "center", valign: "middle",
    });
    // Role
    if (role) {
      slide.addText(role, {
        x: x + 0.1, y: ay + avatarD + 0.55, w: cardW - 0.2, h: 0.35,
        fontSize: 12, fontFace: theme.fonts.body,
        color: scheme.bar, align: "center", valign: "middle",
      });
    }
    // Description
    if (desc) {
      slide.addText(desc, {
        x: x + 0.15, y: ay + avatarD + 0.95, w: cardW - 0.3, h: cardH - avatarD - 1.3,
        fontSize: 11, fontFace: theme.fonts.body,
        color: c.textSub, align: "center", valign: "top",
      });
    }
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 11. comparison — two-column comparison (center arrow) */
function renderComparison(pres, slide, def) {
  renderTwoColumn(pres, slide, def);
  // Center ">>" badge: aligned to the two-column gap center 6.65 and the content-area vertical center 3.55
  if (def.arrow !== false) {
    const d = 0.7;
    const cx = 0.5 + 6.0 + 0.15;   // left column right edge 6.5 + half gap 0.15
    const cy = 1.25 + 4.6 / 2;     // content area y 1.25 + colH/2
    slide.addShape("ellipse", {
      x: cx - d / 2, y: cy - d / 2, w: d, h: d,
      fill: { color: c.primary },
      line: { color: c.bg, width: 2 },  // white outline separates the badge from the two-column card backgrounds
    });
    slide.addText(">>", {
      x: cx - d / 2, y: cy - d / 2, w: d, h: d,
      fontSize: 18, fontFace: theme.fonts.heading, bold: true,
      color: c.bg, align: "center", valign: "middle",
    });
  }
}

/** 11.5 chart — native chart page (bar / line / pie / doughnut)
 *  Single chart: chartType + labels + series; dual charts: charts: [{chartType, chartTitle, labels, series, ...}] */
// Chart palette: primary orange + blue + purple + teal + green + yellow (fully aligned with the new palette, dropping amber's orange-yellow cast)
const CHART_COLORS = ["F7931E", "2F6BFF", "7B61FF", "2BC4B3", "4CA86F", "FFC23C", "E63E31"];

function renderChart(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const charts = (def.charts && def.charts.length) ? def.charts : [def];
  const gap = 0.4;
  const totalW = 12.3;
  const cw = (totalW - gap * (charts.length - 1)) / charts.length;
  charts.forEach((ch, i) => {
    const type = ch.chartType || "bar";
    const labels = ch.labels || [];
    const data = (ch.series || []).map((s) => ({
      name: s.name || "",
      labels,
      values: s.values || [],
    }));
    if (data.length === 0) return;
    const isPie = type === "pie" || type === "doughnut";
    const opts = {
      x: 0.5 + i * (cw + gap),
      y: 1.45,
      w: cw,
      h: ch.h || 4.55,
      chartColors: ch.colors || CHART_COLORS,
      showLegend: isPie || data.length > 1,
      legendPos: "b",
      legendFontSize: 10,
      legendFontFace: theme.fonts.body,
      legendColor: c.textSub,
      showTitle: !!ch.chartTitle,
      title: ch.chartTitle || "",
      titleColor: c.text,
      titleFontSize: 13,
      titleFontFace: theme.fonts.heading,
      dataLabelFontFace: theme.fonts.body,
      dataLabelColor: c.text,
      dataLabelFontSize: 9,
    };
    if (!isPie) {
      // Axis styling (pie/doughnut have no axes)
      opts.catAxisLabelColor = c.textSub;
      opts.catAxisLabelFontSize = 10;
      opts.catAxisLabelFontFace = theme.fonts.body;
      opts.valAxisLabelColor = c.textMuted;
      opts.valAxisLabelFontSize = 9;
      opts.valAxisLabelFontFace = theme.fonts.body;
      opts.valGridLine = { color: c.line, style: "solid", size: 0.5 };
      opts.catGridLine = { style: "none" };
    }
    if (type === "line") {
      opts.lineSize = 2.5;
      opts.lineSmooth = true;
      opts.lineDataSymbol = "circle";
      opts.lineDataSymbolSize = 7;
      if (ch.showValue) opts.showValue = true;
    }
    if (type === "bar") {
      opts.barGapWidthPct = ch.barGapWidthPct || 60;
      if (ch.barDir) opts.barDir = ch.barDir;  // "col" vertical (default) / "bar" horizontal
      if (ch.showValue) opts.showValue = true;
    }
    if (isPie) {
      opts.showPercent = true;
      opts.dataLabelPosition = "outEnd";
      if (type === "doughnut") opts.holeSize = ch.holeSize || 55;
      if (ch.legend === false) opts.showLegend = false;
    }
    slide.addChart(type, data, opts);
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 12. quote — large left-side quote */
function renderQuote(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  // Large quotation-mark block on the left
  slide.addShape("rect", {
    x: 0.5, y: 1.6, w: 0.4, h: 3.5,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addText("\u201C", {
    x: 1.2, y: 1.4, w: 1.5, h: 1.5,
    fontSize: 96, fontFace: theme.fonts.heading, bold: true,
    color: c.primary, align: "left", valign: "top",
  });
  // Quote text
  slide.addText(def.quote || "", {
    x: 1.2, y: 2.3, w: 11.5, h: 2.4,
    fontSize: 22, fontFace: theme.fonts.heading,
    color: c.text, italic: true, align: "left", valign: "top",
  });
  // Author
  if (def.author) {
    slide.addText(`— ${def.author}`, {
      x: 1.2, y: 4.9, w: 11.5, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
}

/** image_text — text/bullet column + image column (side left/right, caption, conclusion bar) */
function imageTextSlide(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const PW = 13.33;
  const MX = theme.safe.xLeft;           // 0.5
  const TOP = theme.safe.contentYTop;    // 1.1
  const BOT = theme.safe.contentYBottom; // 6.1
  const GAP = 0.4;
  const imgObj = typeof def.image === "string" ? { src: def.image } : def.image || {};
  const caption = imgObj.caption || "";
  const hasText = !!(def.text || (def.bullets && def.bullets.length));
  const colW = hasText ? (PW - 2 * MX - GAP) / 2 : PW - 2 * MX;
  // reserve a caption row and conclusion-bar clearance so they never collide
  const imgH = BOT - TOP - (caption ? 0.34 : 0) - (def.conclusion ? 0.55 : 0);
  // image spans the full content width when there is no text column
  const imgX = hasText ? (def.side === "left" ? MX : MX + colW + GAP) : MX; // image defaults to the right
  const txtX = hasText ? (def.side === "left" ? MX + colW + GAP : MX) : MX;
  const img = loadImageAsset(imgObj.src);
  if (img) {
    addImageFit(pres, slide, img, { x: imgX, y: TOP, w: colW, h: imgH, fit: imgObj.fit });
  } else {
    imagePlaceholder(pres, slide, { x: imgX, y: TOP, w: colW, h: imgH }, imgObj.src);
  }
  if (caption) {
    slide.addText(caption, {
      x: imgX, y: TOP + imgH + 0.05, w: colW, h: 0.26, margin: 0,
      fontFace: theme.fonts.body, fontSize: theme.sizes.caption, italic: true, color: c.textSub,
    });
  }
  if (def.text) {
    slide.addText(def.text, {
      x: txtX, y: TOP, w: colW, h: 1.8, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: c.text, lineSpacingMultiple: 1.25,
    });
  }
  if (def.bullets && def.bullets.length) {
    bulletList(slide, txtX, TOP + (def.text ? 1.9 : 0), colW, BOT - TOP - (def.text ? 1.9 : 0), def.bullets);
  }
  if (def.conclusion) {
    drawConclusionBar(slide, def.conclusion, { scheme: "orange" });
  }
  const notes = [def.title, def.text, ...(def.bullets || []), caption].filter(Boolean).join("\n");
  if (notes) slide.addNotes(notes);
}

/** full_image — full-bleed image page; optional white title/caption on a translucent scrim */
function fullImageSlide(pres, slide, def) {
  const BG_DARK = c.secondary; // "1F2937" — must equal meta.json color_scheme.background_dark
  slide.background = { color: BG_DARK };
  const PW = 13.33;
  const PH = 7.5;
  const MX = theme.safe.xLeft; // 0.5
  const imgObj = typeof def.image === "string" ? { src: def.image } : def.image || {};
  const img = loadImageAsset(imgObj.src);
  if (img) {
    addImageFit(pres, slide, img, { x: 0, y: 0, w: PW, h: PH, fit: imgObj.fit });
  } else {
    imagePlaceholder(pres, slide, { x: 0, y: 0, w: PW, h: PH }, imgObj.src);
  }
  const title = def.title || "";
  const caption = def.caption || "";
  const source = def.source || "";
  const hasOverlay = !!(title || caption || source);
  if (hasOverlay) {
    // pptxgenjs has no gradient fills: two stacked translucent bands stand in for the html scrim
    slide.addShape("rect", {
      x: 0, y: PH * 0.42, w: PW, h: PH * 0.3,
      fill: { color: "000000", transparency: 72 }, line: { type: "none" },
    });
    slide.addShape("rect", {
      x: 0, y: PH * 0.72, w: PW, h: PH * 0.28,
      fill: { color: "000000", transparency: 42 }, line: { type: "none" },
    });
    // Overlay text stays within the safe zone (xLeft..xRight) and above footerY (7.05)
    if (title) {
      slide.addText(title, {
        x: MX, y: 5.5, w: theme.safe.xRight - MX, h: 0.85, margin: 0, valign: "top",
        fontFace: theme.fonts.heading, fontSize: theme.sizes.h1, bold: true, color: c.bg,
      });
    }
    if (caption) {
      slide.addText(caption, {
        x: MX, y: 6.4, w: theme.safe.xRight - MX, h: 0.3, margin: 0,
        fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: "D1D5DB", // gray-300 (on-dark muted)
      });
    }
    if (source) {
      slide.addText("Source: " + source, {
        x: MX, y: 6.73, w: theme.safe.xRight - MX, h: 0.26, margin: 0, italic: true,
        fontFace: theme.fonts.body, fontSize: 9, color: "D1D5DB",
      });
    }
  }
  const notes = [title, caption].filter(Boolean).join("\n");
  if (notes) slide.addNotes(notes);
}

/** 13. closing — closing page */
function renderClosing(pres, slide, def) {
  // Background matches content pages (white)
  drawBg(slide);
  // Orange vertical bar echoing the cover (same motif as the content-page header)
  slide.addShape("rect", {
    x: 0, y: 0, w: 0.12, h: 7.5,
    fill: { color: c.primary }, line: { type: "none" },
  });
  // Centered "Thanks" (def.text overrides; default is Thanks)
  slide.addText(def.text || "Thanks", {
    x: 3.17, y: 3.0, w: 7, h: 1.5,
    fontSize: theme.sizes.end, fontFace: theme.fonts.heading,
    color: c.text, align: "center", valign: "middle",
  });
  // Orange-to-red gradient thin line
  slide.addShape("line", {
    x: 5.5, y: 4.7, w: 2.33, h: 0,
    line: { color: c.red, width: 3 },
  });
  slide.addShape("line", {
    x: 5.5, y: 4.7, w: 1.16, h: 0,
    line: { color: c.primary, width: 3 },
  });
  // Subtitle
  if (def.tagline) {
    slide.addText(def.tagline, {
      x: 4.5, y: 5.0, w: 4.33, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: c.textSub, align: "center", valign: "middle",
    });
  }
  // Contact info
  if (def.contact) {
    slide.addText(def.contact, {
      x: 4.5, y: 5.5, w: 4.33, h: 0.4,
      fontSize: 12, fontFace: theme.fonts.body,
      color: c.primary, align: "center", valign: "middle",
    });
  }
}

/* ============================================================
 * Main entry
 * ============================================================ */
const RENDERERS = {
  cover: renderCover,
  agenda: renderAgenda,
  section: renderSection,
  content: renderContent,
  two_column: renderTwoColumn,
  three_column: renderThreeColumn,
  data: renderData,
  kpi: renderKpi,
  timeline: renderTimeline,
  team: renderTeam,
  comparison: renderComparison,
  chart: renderChart,
  quote: renderQuote,
  image_text: imageTextSlide,
  full_image: fullImageSlide,
  closing: renderClosing,
};

async function createPresentation(content, options = {}) {
  CONTENT_DIR = options.contentDir || process.cwd();
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE";  // 13.33 × 7.5 in (16:9 wide)
  pres.title = (content.meta && content.meta.title) || "FusionBank Presentation";
  pres.author = (content.meta && content.meta.author) || "Fusion Bank";
  pres.company = "Fusion Bank";

  const slides = (content.slides || []).filter((s) => RENDERERS[s.type]);
  const total = slides.length;

  for (let i = 0; i < slides.length; i++) {
    const def = { ...slides[i], _pageNo: i + 1, _total: total };
    const slide = pres.addSlide();
    RENDERERS[def.type](pres, slide, def);
  }

  const output = options.output || "fusionbank-output.pptx";
  await pres.writeFile({ fileName: output });
  return output;
}

module.exports = {
  createPresentation,
  theme,
  layouts: Object.keys(RENDERERS),
};
