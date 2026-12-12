/**
 * Tencent Group template — PptxGenJS implementation
 *
 * Visual signature:
 *   - Cover / section divider / closing: deep blue background + multi-layer geometric overlay blocks
 *   - Content pages: white background + top-right diagonal-cut blue accent
 *   - Palette: Tencent blue 0052D9 + 5-color system (cyan/green/orange/gray)
 *   - Fonts: Microsoft YaHei (Chinese) + Arial (Latin/numbers)
 *
 * Entry: createPresentation(content, options)
 *   - content: pptx-writer standard content JSON (see references/content-schema.md)
 *   - options.output: output file path
 *
 * Assets: none external (all geometric blocks are code-generated)
 */

"use strict";

const pptxgen = require("pptxgenjs");
const fs = require("fs");
const path = require("path");

/* ============================================================
 * Theme — fully aligned with meta.json / spec.md
 * ============================================================ */
const theme = {
  colors: {
    primary: "0052D9",       // Tencent primary blue
    secondary: "1A1A1A",     // primary text
    textSub: "53585F",       // secondary text (text color reference #2)
    textMuted: "97A4AD",     // muted text (text color reference #3)
    line: "D7D7D6",          // divider (from the neutral palette D7D7D6, matches the original file)
    bg: "FFFFFF",            // content page background
    bgGrid: "F5F5F5",        // section divider background
    onDark: "FFFFFF",        // white text on dark
    onDarkMuted: "C9D6E8",   // semi-transparent white on dark
  },
  // The 5-color primary palette is taken from the original file's "graphic color reference" palette image (image26.png)
  // Text colors are taken from the original file's "text color reference" palette (lower half of the same image)
  // Decorative yellow comes from small labels/lines in the original file's layouts (slideLayout23 etc., value FBAE40)
  accents: {
    blue:   { fill: "0052D9", bg: "DDE7F8" },  // #0052D9 Tencent primary blue
    cyan:   { fill: "66BCD7", bg: "E5F3F8" },  // #66BCD7 cyan
    green:  { fill: "A6CE58", bg: "EBF3DC" },  // #A6CE58 green
    orange: { fill: "EE7E47", bg: "FAE5DA" },  // #EE7E47 orange
    gray:   { fill: "D7D7D6", bg: "F0F0F0" },  // #D7D7D6 neutral gray
    yellow: { fill: "FBAE40", bg: "FDEFD8" },  // #FBAE40 decorative yellow (layout small labels/lines)
  },
  fonts: {
    heading: "Microsoft YaHei",
    body: "Microsoft YaHei",
    number: "Arial",
    latin: "Arial",
  },
  sizes: {
    h1: 48,
    h2: 30,
    title: 22,
    sectionNum: 72,
    thanks: 88,
    cardTitle: 16,
    body: 14,
    caption: 11,
  },
  // Safe area (inches, LAYOUT_WIDE 13.33 × 7.5)
  safe: {
    xLeft: 0.4,
    xRight: 12.9,
    contentYTop: 1.0,
    contentYBottom: 6.5,
    footerY: 7.15,
  },
};

const c = theme.colors;

// full_image page background — must match meta.json color_scheme.background_dark exactly
// (deck parity gate vs the html engine, which derives it from meta.json)
const BG_DARK = "0052D9";

/* ============================================================
 * Basic drawing
 * ============================================================ */

/** Content page white background. */
function drawBg(slide) {
  slide.background = { color: c.bg };
}

/** Light gray background (for section dividers) */
function drawGridBg(slide) {
  slide.background = { color: c.bgGrid };
}

/** Geometric overlays: signature multi-layer blocks for cover/closing */
function drawGeometricBlocks(slide, variant = "cover") {
  // Base: primary blue
  slide.background = { color: c.primary };
  if (variant === "cover") {
    // Large semi-transparent rectangle on the left
    slide.addShape("rect", {
      x: 0, y: 0, w: 4.5, h: 7.5,
      fill: { color: "003FA3", transparency: 30 },
      line: { type: "none" },
    });
    // Small color block, bottom-right (cyan)
    slide.addShape("rect", {
      x: 9.5, y: 5.5, w: 3.83, h: 2.0,
      fill: { color: theme.accents.cyan.fill, transparency: 60 },
      line: { type: "none" },
    });
    // Top-right diagonal-cut trapezoid (using trapezoid)
    slide.addShape("trapezoid", {
      x: 9.5, y: 0, w: 3.83, h: 7.5,
      fill: { color: "1A5DDB", transparency: 50 },
      line: { type: "none" },
      rotate: 0,
    });
  } else if (variant === "closing") {
    // Denser geometry on the closing page
    slide.addShape("rect", {
      x: 0, y: 4.0, w: 13.33, h: 3.5,
      fill: { color: "003FA3", transparency: 35 },
      line: { type: "none" },
    });
    slide.addShape("rect", {
      x: 8.5, y: 0, w: 4.83, h: 7.5,
      fill: { color: "1A5DDB", transparency: 50 },
      line: { type: "none" },
    });
    slide.addShape("rect", {
      x: 0, y: 6.5, w: 5.0, h: 1.0,
      fill: { color: theme.accents.cyan.fill, transparency: 70 },
      line: { type: "none" },
    });
  }
}

/** Diagonal accent: small triangle at the content page's top-right corner */
function drawDiagonalCorner(slide) {
  // Single triangle: diagonal cut (top-left → top-right → bottom-right), occupying the 1.5 × 1.5 top-right area
  slide.addShape("rtTriangle", {
    x: 11.83, y: 0, w: 1.5, h: 1.5,
    fill: { color: c.primary },
    line: { type: "none" },
  });
}

/** Content page header: kicker (number + gray text) + large title (primary blue) */
function drawContentHeader(slide, { title, pageNo, total, kicker, source }) {
  // Top kicker (blue square number + gray text)
  if (kicker) {
    const m = kicker.match(/^(\d+)\s+(.*)$/);
    if (m) {
      slide.addShape("rect", {
        x: 0.5, y: 0.4, w: 0.36, h: 0.36,
        fill: { color: c.primary }, line: { type: "none" },
      });
      slide.addText(m[1], {
        x: 0.5, y: 0.4, w: 0.36, h: 0.36,
        fontSize: 14, fontFace: theme.fonts.number, bold: true,
        color: c.onDark, align: "center", valign: "middle",
      });
      slide.addText(m[2], {
        x: 0.95, y: 0.4, w: 8.0, h: 0.36,
        fontSize: 12, fontFace: theme.fonts.body,
        color: c.textSub, align: "left", valign: "middle",
      });
    } else {
      slide.addText(kicker, {
        x: 0.5, y: 0.4, w: 8.0, h: 0.36,
        fontSize: 12, fontFace: theme.fonts.body,
        color: c.textSub, align: "left", valign: "middle",
      });
    }
  }
  // Large title
  if (title) {
    slide.addText(title, {
      x: 0.5, y: 0.85, w: 10.0, h: 0.6,
      fontSize: theme.sizes.title, fontFace: theme.fonts.heading,
      color: c.primary, bold: true, align: "left", valign: "middle",
    });
  }
  // Divider under the title
  slide.addShape("line", {
    x: 0.5, y: 1.5, w: 12.0, h: 0,
    line: { color: c.line, width: 0.5 },
  });
  // Bottom-right page number
  if (pageNo != null) {
    const pageText = total
      ? `${String(pageNo).padStart(2, "0")}`
      : `${pageNo}`;
    slide.addText(pageText, {
      x: 12.0, y: theme.safe.footerY, w: 0.8, h: 0.3,
      fontSize: 9, fontFace: theme.fonts.number,
      color: c.textMuted, align: "right",
    });
  }
  // Thin footer divider
  slide.addShape("line", {
    x: 0.5, y: 7.05, w: 12.0, h: 0,
    line: { color: c.line, width: 0.5 },
  });
  // Source note
  if (source) {
    slide.addText(`Source: ${source}`, {
      x: 0.5, y: theme.safe.footerY, w: 9.0, h: 0.3,
      fontSize: 9, fontFace: theme.fonts.body,
      color: c.textMuted, italic: true, align: "left",
    });
  }
}

/** Tencent logo text (white, top-left / bottom-left) */
function drawTencentLogo(slide, x, y, opts = {}) {
  const size = opts.size || 0.4;
  const color = opts.color || c.onDark;
  // "Tencent" italic bold + "腾讯" regular
  slide.addText(
    [
      { text: "Tencent", options: { fontFace: theme.fonts.latin, bold: true, italic: true, fontSize: size * 32, color } },
      { text: " 腾讯", options: { fontFace: theme.fonts.heading, fontSize: size * 32, color } },
    ],
    { x, y, w: 3.0, h: size, align: "left", valign: "middle" }
  );
}

/** Callout bar: rounded soft background + left color bar + text */
function drawCalloutBar(slide, text, opts = {}) {
  const y = opts.y || 6.5;
  const accent = theme.accents[opts.scheme || "blue"];
  slide.addShape("roundRect", {
    x: 0.5, y, w: 12.3, h: 0.5,
    fill: { color: accent.bg },
    line: { type: "none" },
    rectRadius: 0.04,
  });
  slide.addShape("rect", {
    x: 0.5, y, w: 0.08, h: 0.5,
    fill: { color: accent.fill }, line: { type: "none" },
  });
  slide.addText(text, {
    x: 0.75, y, w: 12.0, h: 0.5,
    fontSize: theme.sizes.body, fontFace: theme.fonts.heading,
    color: c.secondary, bold: true, align: "left", valign: "middle",
  });
}

/** Number block: blue background, white text (kicker/agenda use) */
function drawNumberBlock(slide, x, y, num, opts = {}) {
  const d = opts.d || 0.42;
  slide.addShape("rect", {
    x, y, w: d, h: d,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addText(String(num), {
    x, y, w: d, h: d,
    fontSize: 14, fontFace: theme.fonts.number, bold: true,
    color: c.onDark, align: "center", valign: "middle",
  });
}

/* ============================================================
 * Common components
 * ============================================================ */

/** 5-color swatch grid (common for data showcases) */
function colorCardGrid(slide, items, opts = {}) {
  const cols = opts.cols || 5;
  const cardH = opts.cardH || 1.4;
  const totalW = 12.0;
  const marginX = (13.33 - totalW) / 2;
  const gap = 0.15;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const y0 = opts.y || 1.7;
  const fallbackSchemes = ["blue", "cyan", "green", "orange", "gray"];
  items.forEach((it, i) => {
    const schemeKey = it.scheme || fallbackSchemes[i % 5];
    const accent = theme.accents[schemeKey] || theme.accents.blue;
    // Custom fill takes precedence (for chart palettes and other non-primary-palette cases)
    const fillColor = (typeof it.color === "string" && it.color) ? it.color : accent.fill;
    const bgColor  = (typeof it.bg   === "string" && it.bg)   ? it.bg   : accent.bg;
    const x = marginX + i * (cardW + gap);
    slide.addShape("rect", {
      x, y: y0, w: cardW, h: cardH,
      fill: { color: fillColor },
      line: { type: "none" },
    });
    // Text color: auto-picked by background brightness (custom colors have unknown luminance, so estimate via luminance)
    const luminance = (hex) => {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    };
    const textColor = (luminance(fillColor) > 0.6) ? c.secondary : c.onDark;
    slide.addText(
      [
        { text: it.cmyk || "", options: { fontSize: 9, fontFace: theme.fonts.body, color: textColor, breakLine: true } },
        { text: it.rgb || "", options: { fontSize: 9, fontFace: theme.fonts.body, color: textColor, breakLine: true } },
        { text: it.hex || "", options: { fontSize: 11, fontFace: theme.fonts.number, bold: true, color: textColor } },
      ],
      { x: x + 0.15, y: y0 + 0.1, w: cardW - 0.3, h: cardH - 0.2, align: "left", valign: "top" }
    );
  });
}

/** bullet list — multi-line \n separated */
/** icon_grid — icon grid (square icon containers + labels + descriptions, matching the Tencent geometric language) */
function iconGrid(slide, items, opts = {}) {
  const cols = opts.cols || 4;
  const totalW = 12.0;
  const marginX = 0.65;
  const gap = 0.2;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = opts.cardH || 1.7;
  const y0 = opts.y || 1.7;
  const accentKeys = ["blue", "cyan", "green", "orange"];
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = marginX + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const accent = theme.accents[it.scheme || accentKeys[i % 4]];
    // Card base (white card, thin border, square corners)
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: c.bg },
      line: { color: c.line, width: 0.75 },
    });
    // Icon square (left, vertically centered)
    const d = 0.7;
    const ix = x + 0.22;
    const iy = y + (cardH - d) / 2;
    slide.addShape("rect", {
      x: ix, y: iy, w: d, h: d,
      fill: { color: accent.bg },
      line: { color: accent.fill, width: 0.75 },
    });
    if (it.icon) {
      slide.addText(it.icon, {
        x: ix, y: iy, w: d, h: d,
        fontSize: 20, fontFace: theme.fonts.heading,
        color: accent.fill, bold: true, align: "center", valign: "middle",
      });
    }
    // Label
    slide.addText(it.label || "", {
      x: x + 1.1, y: y + 0.25, w: cardW - 1.25, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading,
      color: c.secondary, bold: true, align: "left", valign: "top",
    });
    // Description
    slide.addText(it.desc || "", {
      x: x + 1.1, y: y + 0.68, w: cardW - 1.25, h: cardH - 0.8,
      fontSize: 10.5, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
  });
}

/** step_flow — horizontal step flow (square step cards + number blocks + arrows) */
function stepFlow(slide, items, opts = {}) {
  const y = opts.y || 2.5;
  const x0 = 0.65;
  const totalW = 12.0;
  const n = items.length;
  const gap = 0.35;
  const cellW = (totalW - gap * (n - 1)) / n;
  const accentKeys = ["blue", "cyan", "green", "orange"];
  items.forEach((it, i) => {
    let label, desc, schemeKey;
    if (Array.isArray(it)) {
      [label, desc, schemeKey] = it;
      schemeKey = schemeKey || accentKeys[i % 4];
    } else {
      label = it.label || "";
      desc = it.desc || "";
      schemeKey = it.scheme || accentKeys[i % 4];
    }
    const accent = theme.accents[schemeKey] || theme.accents.blue;
    const x = x0 + i * (cellW + gap);
    // Step card
    slide.addShape("rect", {
      x, y, w: cellW, h: 1.15,
      fill: { color: accent.bg },
      line: { type: "none" },
    });
    // Number block
    // Number block (avoids drawNumberBlock's glyph-width limit)
    slide.addShape("rect", {
      x: x + 0.18, y: y + 0.15, w: 0.5, h: 0.32,
      fill: { color: c.primary }, line: { type: "none" },
    });
    slide.addText(String(i + 1).padStart(2, "0"), {
      x: x + 0.18, y: y + 0.15, w: 0.5, h: 0.32,
      fontSize: 11, fontFace: theme.fonts.number, bold: true,
      color: c.onDark, align: "center", valign: "middle",
    });
    // Title
    slide.addText(label, {
      x: x + 0.15, y: y + 0.5, w: cellW - 0.3, h: 0.32,
      fontSize: 13, fontFace: theme.fonts.heading, bold: true,
      color: accent.fill, align: "left", valign: "top",
    });
    // Description
    slide.addText(desc, {
      x: x + 0.15, y: y + 0.82, w: cellW - 0.3, h: 0.28,
      fontSize: 10, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
    // Arrow
    if (i < n - 1) {
      slide.addText("\u2192", {
        x: x + cellW, y, w: gap, h: 1.15,
        fontSize: 20, fontFace: theme.fonts.number, bold: true,
        color: c.textMuted, align: "center", valign: "middle",
      });
    }
  });
}

/** bullet list — generic bulleted list */
function bulletList(slide, x, y, w, h, items) {
  const lines = items.map((t) => (typeof t === "object" && t !== null ? t.text : t));
  slide.addText(lines.join("\n"), {
    x, y, w, h,
    fontSize: theme.sizes.body, fontFace: theme.fonts.body,
    color: c.secondary, align: "left", valign: "top",
    paraSpaceAfter: 6, bullet: { code: "25CF" },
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
  slide.addShape(pres.ShapeType.roundRect, {
    x: box.x, y: box.y, w: box.w, h: box.h, rectRadius: 0.06,
    fill: { color: c.bgGrid }, line: { color: c.line, width: 0.75 },
  });
  slide.addText("image unavailable: " + path.basename(String(src || "")), {
    x: box.x, y: box.y + box.h / 2 - 0.2, w: box.w, h: 0.4, margin: 0, align: "center",
    fontFace: theme.fonts.body, fontSize: theme.sizes.caption, italic: true, color: c.textMuted,
  });
}

/* ============================================================
 * Layout renderers
 * ============================================================ */

/** 1. Cover */
function renderCover(pres, slide, def) {
  drawGeometricBlocks(slide, "cover");
  drawTencentLogo(slide, 0.6, 0.5, { size: 0.42 });
  // Main title
  slide.addText(def.title || "", {
    x: 0.6, y: 2.4, w: 9.5, h: 1.3,
    fontSize: theme.sizes.h1, fontFace: theme.fonts.heading,
    color: c.onDark, bold: true, align: "left", valign: "middle",
  });
  // Subtitle
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 0.6, y: 3.7, w: 9.5, h: 0.5,
      fontSize: 20, fontFace: theme.fonts.heading,
      color: c.onDarkMuted, align: "left", valign: "middle",
    });
  }
  // Date / version
  if (def.date || def.date_version) {
    slide.addText(def.date || def.date_version, {
      x: 0.6, y: 4.3, w: 9.5, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: c.onDarkMuted, align: "left", valign: "middle",
    });
  }
  // Bottom tagline
  if (def.tagline) {
    slide.addText(def.tagline, {
      x: 0.6, y: 6.6, w: 9.5, h: 0.4,
      fontSize: 12, fontFace: theme.fonts.body, italic: true,
      color: c.onDarkMuted, align: "left", valign: "middle",
    });
  }
}

/** 2. Agenda */
function renderAgenda(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, { title: def.title || "目录", kicker: "" });
  const items = def.items || [];
  const y0 = 2.0;
  const rowH = 0.7;
  items.forEach((it, i) => {
    let num, name, page;
    if (Array.isArray(it)) {
      [num, name, page] = it;
    } else {
      num = it.num || String(i + 1);
      name = it.name || it.title || "";
      page = it.page || "";
    }
    const y = y0 + i * rowH;
    drawNumberBlock(slide, 1.5, y + 0.05, num, { d: 0.5 });
    slide.addText(name, {
      x: 2.2, y, w: 7.0, h: rowH,
      fontSize: 18, fontFace: theme.fonts.heading, bold: true,
      color: c.secondary, align: "left", valign: "middle",
    });
    if (page) {
      slide.addText(page, {
        x: 9.5, y, w: 2.0, h: rowH,
        fontSize: 12, fontFace: theme.fonts.number,
        color: c.textSub, align: "right", valign: "middle",
      });
    }
  });
}

/** 3. Section divider */
function renderSection(pres, slide, def) {
  drawBg(slide);
  // Large deep-blue block on the right (right 1/3 + slightly cut top corner)
  slide.addShape("rect", {
    x: 8.0, y: 0, w: 5.33, h: 7.5,
    fill: { color: c.primary }, line: { type: "none" },
  });
  // Small diagonal-cut top corner (using rtTriangle)
  slide.addShape("rtTriangle", {
    x: 7.0, y: 0, w: 1.0, h: 1.5,
    fill: { color: c.primary }, line: { type: "none" },
  });
  // Large number in a blue square, left side
  const num = def.num || "01";
  slide.addShape("rect", {
    x: 0.6, y: 1.5, w: 1.8, h: 1.8,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addText(num, {
    x: 0.6, y: 1.5, w: 1.8, h: 1.8,
    fontSize: 72, fontFace: theme.fonts.number, bold: true,
    color: c.onDark, align: "center", valign: "middle",
  });
  // Title
  slide.addText(def.title || "", {
    x: 0.6, y: 3.5, w: 6.8, h: 0.8,
    fontSize: theme.sizes.h2, fontFace: theme.fonts.heading, bold: true,
    color: c.primary, align: "left", valign: "middle",
  });
  // Subtitle
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 0.6, y: 4.3, w: 6.8, h: 0.5,
      fontSize: 16, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
  // Small bottom color bar
  const accentKeys = ["blue", "cyan", "green", "orange"];
  const accent = theme.accents[def.scheme || accentKeys[(parseInt(num) || 1) - 1] || "blue"];
  slide.addShape("rect", {
    x: 0.6, y: 5.0, w: 1.0, h: 0.08,
    fill: { color: accent.fill }, line: { type: "none" },
  });
}

/** 4. Generic content page */
function renderContent(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total,
    kicker: def.kicker, source: def.source,
  });
  const blocks = def.blocks || [];
  let cursorY = 1.7;
  blocks.forEach((b) => {
    const blockH = b.h || 1.4;
    if (b.type === "bullets") {
      bulletList(slide, 0.5, cursorY, 12.3, blockH, b.items || []);
    } else if (b.type === "paragraph") {
      slide.addText(b.text || "", {
        x: 0.5, y: cursorY, w: 12.3, h: blockH,
        fontSize: theme.sizes.body, fontFace: theme.fonts.body,
        color: c.secondary, align: "left", valign: "top",
      });
    } else if (b.type === "color_grid") {
      colorCardGrid(slide, b.items || [], {
        y: cursorY,
        cardH: b.cardH || 1.4,
        cols: b.cols,  // custom column count (default 5)
      });
    } else if (b.type === "icon_grid") {
      iconGrid(slide, b.items || [], { y: cursorY, cardH: b.cardH || 1.7, cols: b.cols });
    } else if (b.type === "step_flow") {
      stepFlow(slide, b.items || [], { y: cursorY });
    } else if (b.type === "callout") {
      drawCalloutBar(slide, b.text || "", { y: cursorY, scheme: b.scheme || "blue" });
    }
    cursorY += blockH + 0.2;
  });
  if (def.conclusion) {
    drawCalloutBar(slide, def.conclusion, { y: 6.4 });
  }
}

/** 5. Two column */
function renderTwoColumn(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total,
    kicker: def.kicker, source: def.source,
  });
  const left = def.left || {};
  const right = def.right || {};
  const colW = 5.8;
  const colH = 4.4;
  const y = 1.8;
  // Columns centered as a whole: total width 2×5.8+0.3=11.9, start (13.33-11.9)/2=0.715
  const x0 = (13.33 - (colW * 2 + 0.3)) / 2;
  [left, right].forEach((col, i) => {
    const x = x0 + i * (colW + 0.3);
    const accent = theme.accents[col.scheme || (i === 0 ? "blue" : "cyan")];
    // Card base
    slide.addShape("rect", {
      x, y, w: colW, h: colH,
      fill: { color: accent.bg },
      line: { type: "none" },
    });
    // Top color bar
    slide.addShape("rect", {
      x, y, w: colW, h: 0.06,
      fill: { color: accent.fill }, line: { type: "none" },
    });
    // Title
    if (col.title) {
      slide.addText(col.title, {
        x: x + 0.25, y: y + 0.2, w: colW - 0.5, h: 0.5,
        fontSize: 18, fontFace: theme.fonts.heading, bold: true,
        color: accent.fill, align: "left", valign: "middle",
      });
    }
    // Content
    const innerY = y + 0.85;
    const innerH = colH - 1.0;
    if (col.bullets) {
      bulletList(slide, x + 0.25, innerY, colW - 0.5, innerH, col.bullets);
    } else if (col.items) {
      const itemH = innerH / col.items.length;
      col.items.forEach((it, j) => {
        const ity = innerY + j * itemH;
        slide.addText(
          typeof it === "string" ? it : it.text,
          {
            x: x + 0.25, y: ity, w: colW - 0.5, h: itemH,
            fontSize: 12, fontFace: theme.fonts.body,
            color: c.secondary, align: "left", valign: "top",
            bullet: { code: "25CF" },
          }
        );
      });
    } else if (col.text) {
      slide.addText(col.text, {
        x: x + 0.25, y: innerY, w: colW - 0.5, h: innerH,
        fontSize: theme.sizes.body, fontFace: theme.fonts.body,
        color: c.secondary, align: "left", valign: "top",
      });
    }
  });
  if (def.conclusion) drawCalloutBar(slide, def.conclusion);
}

/** 6. Three column (common for 5-color swatch showcases) */
function renderThreeColumn(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total,
    kicker: def.kicker, source: def.source,
  });
  const items = def.items || [];
  if (def.layout === "color_grid") {
    colorCardGrid(slide, items, { y: 1.7, cardH: def.cardH || 1.6 });
  } else {
    const cols = Math.min(items.length, 3);
    const totalW = 12.0;
    const gap = 0.2;
    const cardW = (totalW - gap * (cols - 1)) / cols;
    const cardH = def.cardH || 3.6;
    const y0 = 1.7;
    items.forEach((it, i) => {
      const accent = theme.accents[it.scheme || ["blue", "cyan", "green"][i % 3]];
      const x = 0.65 + i * (cardW + gap);
      slide.addShape("rect", {
        x, y: y0, w: cardW, h: cardH,
        fill: { color: accent.bg },
        line: { type: "none" },
      });
      slide.addShape("rect", {
        x, y: y0, w: cardW, h: 0.06,
        fill: { color: accent.fill }, line: { type: "none" },
      });
      if (it.title) {
        slide.addText(it.title, {
          x: x + 0.2, y: y0 + 0.2, w: cardW - 0.4, h: 0.5,
          fontSize: 18, fontFace: theme.fonts.heading, bold: true,
          color: accent.fill, align: "left", valign: "top",
        });
      }
      if (it.desc) {
        slide.addText(it.desc, {
          x: x + 0.2, y: y0 + 0.85, w: cardW - 0.4, h: cardH - 1.0,
          fontSize: 12, fontFace: theme.fonts.body,
          color: c.secondary, align: "left", valign: "top",
        });
      }
    });
  }
  if (def.conclusion) drawCalloutBar(slide, def.conclusion);
}

/** 7. data — table */
function renderData(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total,
    kicker: def.kicker, source: def.source,
  });
  const headers = def.headers || [];
  const rows = def.rows || [];
  if (rows.length === 0) return;
  // Header
  const totalW = 12.0;
  const x0 = 0.65;
  const y0 = 1.8;
  const cw = totalW / headers.length;
  const headerH = 0.5;
  slide.addShape("rect", {
    x: x0, y: y0, w: totalW, h: headerH,
    fill: { color: c.primary }, line: { type: "none" },
  });
  headers.forEach((h, i) => {
    slide.addText(String(h), {
      x: x0 + i * cw + 0.15, y: y0, w: cw - 0.3, h: headerH,
      fontSize: 12, fontFace: theme.fonts.heading, bold: true,
      color: c.onDark, align: "left", valign: "middle",
    });
  });
  // Data rows
  const rowH = 0.5;
  const accentKeys = ["blue", "cyan", "green", "orange", "gray"];
  rows.forEach((row, ri) => {
    const ry = y0 + headerH + ri * rowH;
    if (ri % 2 === 1) {
      slide.addShape("rect", {
        x: x0, y: ry, w: totalW, h: rowH,
        fill: { color: "DDE7F8" }, line: { type: "none" },
      });
    }
    // Left color bar
    const accent = theme.accents[accentKeys[ri % 5]];
    slide.addShape("rect", {
      x: x0, y: ry, w: 0.06, h: rowH,
      fill: { color: accent.fill }, line: { type: "none" },
    });
    row.forEach((cell, ci) => {
      const spec = typeof cell === "object" && cell !== null ? cell : { text: cell };
      slide.addText(String(spec.text || ""), {
        x: x0 + ci * cw + 0.15, y: ry, w: cw - 0.3, h: rowH,
        fontSize: 11, fontFace: theme.fonts.body,
        color: spec.color || c.secondary,
        bold: !!spec.bold, align: "left", valign: "middle",
      });
    });
  });
  if (def.conclusion) drawCalloutBar(slide, def.conclusion);
}

/** 8. kpi */
function renderKpi(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total,
    kicker: def.kicker, source: def.source,
  });
  const items = def.items || [];
  if (items.length === 0) return;
  const cols = Math.min(items.length, 4);
  const totalW = 12.0;
  const gap = 0.15;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = 2.2;
  const y0 = 2.0;
  items.forEach((it, i) => {
    const accent = theme.accents[it.scheme || ["blue", "cyan", "green", "orange"][i % 4]];
    const x = 0.65 + i * (cardW + gap);
    slide.addShape("rect", {
      x, y: y0, w: cardW, h: cardH,
      fill: { color: accent.bg },
      line: { type: "none" },
    });
    slide.addShape("rect", {
      x, y: y0, w: cardW, h: 0.06,
      fill: { color: accent.fill }, line: { type: "none" },
    });
    // Large value
    slide.addText(it.value, {
      x: x + 0.2, y: y0 + 0.4, w: cardW - 0.4, h: 0.9,
      fontSize: 40, fontFace: theme.fonts.number, bold: true,
      color: accent.fill, align: "left", valign: "middle",
    });
    // Label
    slide.addText(it.label, {
      x: x + 0.2, y: y0 + 1.35, w: cardW - 0.4, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading,
      color: c.secondary, align: "left", valign: "top",
    });
    // Change
    if (it.change) {
      slide.addText(it.change, {
        x: x + 0.2, y: y0 + 1.75, w: cardW - 0.4, h: 0.35,
        fontSize: 11, fontFace: theme.fonts.body, italic: true,
        color: c.textSub, align: "left", valign: "top",
      });
    }
  });
  if (def.conclusion) drawCalloutBar(slide, def.conclusion);
}

/** 9. timeline — horizontal timeline */
function renderTimeline(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total,
    kicker: def.kicker, source: def.source,
  });
  const items = def.items || [];
  if (items.length === 0) return;
  const yLine = 3.5;
  const x0 = 0.65;
  const totalW = 12.0;
  const gap = 0.15;
  const cellW = (totalW - gap * (items.length - 1)) / items.length;
  // Base line
  slide.addShape("line", {
    x: x0, y: yLine, w: totalW, h: 0,
    line: { color: c.line, width: 1.5 },
  });
  const accentKeys = ["blue", "cyan", "green", "orange"];
  items.forEach((it, i) => {
    const accent = theme.accents[it.scheme || accentKeys[i % 4]];
    const cx = x0 + i * (cellW + gap) + cellW / 2;
    // Node circle
    slide.addShape("ellipse", {
      x: cx - 0.18, y: yLine - 0.18, w: 0.36, h: 0.36,
      fill: { color: accent.fill }, line: { color: c.bg, width: 2 },
    });
    // Time (above)
    slide.addText(it.time || "", {
      x: cx - cellW / 2, y: yLine - 1.0, w: cellW, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: accent.fill, align: "center", valign: "middle",
    });
    // Label (below)
    slide.addText(it.label || "", {
      x: cx - cellW / 2, y: yLine + 0.35, w: cellW, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: c.secondary, align: "center", valign: "middle",
    });
    // Description
    slide.addText(it.desc || "", {
      x: cx - cellW / 2, y: yLine + 0.85, w: cellW, h: 1.0,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textSub, align: "center", valign: "top",
    });
  });
  if (def.conclusion) drawCalloutBar(slide, def.conclusion);
}

/** 10. team */
function renderTeam(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total,
    kicker: def.kicker, source: def.source,
  });
  const members = def.members || [];
  if (members.length === 0) return;
  const cols = Math.min(members.length, 4);
  const totalW = 12.0;
  const gap = 0.2;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = 3.0;
  const y0 = 1.8;
  const accentKeys = ["blue", "cyan", "green", "orange"];
  members.forEach((m, i) => {
    const accent = theme.accents[m.scheme || accentKeys[i % 4]];
    const x = 0.65 + i * (cardW + gap);
    slide.addShape("rect", {
      x, y: y0, w: cardW, h: cardH,
      fill: { color: c.bg },
      line: { color: c.line, width: 0.75 },
    });
    // Avatar placeholder square
    const avatarD = 1.0;
    const ax = x + cardW / 2 - avatarD / 2;
    const ay = y0 + 0.3;
    slide.addShape("rect", {
      x: ax, y: ay, w: avatarD, h: avatarD,
      fill: { color: accent.bg },
      line: { color: accent.fill, width: 1.5 },
    });
    slide.addText((m.name || "?").charAt(0), {
      x: ax, y: ay, w: avatarD, h: avatarD,
      fontSize: 32, fontFace: theme.fonts.heading, bold: true,
      color: accent.fill, align: "center", valign: "middle",
    });
    // Name
    slide.addText(m.name, {
      x: x + 0.1, y: ay + avatarD + 0.15, w: cardW - 0.2, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: c.secondary, align: "center", valign: "middle",
    });
    // Role
    if (m.role) {
      slide.addText(m.role, {
        x: x + 0.1, y: ay + avatarD + 0.55, w: cardW - 0.2, h: 0.35,
        fontSize: 11, fontFace: theme.fonts.body,
        color: accent.fill, align: "center", valign: "middle",
      });
    }
  });
  if (def.conclusion) drawCalloutBar(slide, def.conclusion);
}

/** 11. comparison — two-column comparison */
function renderComparison(pres, slide, def) {
  renderTwoColumn(pres, slide, def);
  // Central >> badge: aligned to the column-gap center 6.665 and the content-area vertical center 4.0
  if (def.arrow !== false) {
    const d = 0.55;
    const cx = 13.33 / 2;
    const cy = 1.8 + 4.4 / 2;  // renderTwoColumn: y=1.8, colH=4.4
    slide.addShape("ellipse", {
      x: cx - d / 2, y: cy - d / 2, w: d, h: d,
      fill: { color: c.primary }, line: { color: c.bg, width: 2 },
    });
    slide.addText(">>", {
      x: cx - d / 2, y: cy - d / 2, w: d, h: d,
      fontSize: 16, fontFace: theme.fonts.heading, bold: true,
      color: c.onDark, align: "center", valign: "middle",
    });
  }
}

/** 11.5 chart — native chart page (bar / line / pie / doughnut)
 *  Single chart: chartType + labels + series; multiple charts: charts: [{chartType, chartTitle, labels, series, ...}] */
const CHART_COLORS = ["0052D9", "66BCD7", "A6CE58", "EE7E47", "FBAE40"];

function renderChart(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total,
    kicker: def.kicker, source: def.source,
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
      titleColor: c.secondary,
      titleFontSize: 13,
      titleFontFace: theme.fonts.heading,
      dataLabelFontFace: theme.fonts.body,
      dataLabelColor: c.secondary,
      dataLabelFontSize: 9,
    };
    if (!isPie) {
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
      if (ch.barDir) opts.barDir = ch.barDir;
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
  if (def.conclusion) drawCalloutBar(slide, def.conclusion);
}

/** 12. quote — large quote block on the left */
function renderQuote(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total,
    kicker: def.kicker, source: def.source,
  });
  // Large quotation mark on the left
  slide.addText("\u201C", {
    x: 0.5, y: 1.7, w: 1.5, h: 1.5,
    fontSize: 96, fontFace: theme.fonts.heading, bold: true,
    color: c.primary, align: "left", valign: "top",
  });
  // Quote
  slide.addText(def.quote || "", {
    x: 1.5, y: 2.5, w: 11.0, h: 2.4,
    fontSize: 22, fontFace: theme.fonts.heading,
    color: c.secondary, italic: true, align: "left", valign: "top",
  });
  // Author
  if (def.author) {
    slide.addText(`— ${def.author}`, {
      x: 1.5, y: 5.2, w: 11.0, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
}

/** 12.5 image_text — title + one column text/bullets, one column image (cover/contain fit) */
function imageTextSlide(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total,
    kicker: def.kicker, source: def.source,
  });
  const PW = 13.33;
  const PH = 7.5;
  const MX = theme.safe.xLeft;            // 0.4
  const TOP = 1.7;                        // content top as renderContent uses
  const BOT = theme.safe.contentYBottom;  // 6.5
  const GAP = 0.4;
  const imgObj = typeof def.image === "string" ? { src: def.image } : def.image || {};
  const caption = imgObj.caption || "";
  const hasText = !!(def.text || (def.bullets && def.bullets.length));
  const colW = hasText ? (PW - 2 * MX - GAP) / 2 : PW - 2 * MX;
  // reserve the caption row and callout-bar clearance so they never collide
  const imgH = BOT - TOP - (caption ? 0.34 : 0) - (def.conclusion ? 0.55 : 0);
  const imgX = hasText ? (def.side === "left" ? MX : MX + colW + GAP) : MX; // no text column → image spans from the left margin
  const txtX = def.side === "left" ? MX + colW + GAP : MX;
  const img = loadImageAsset(imgObj.src);
  if (img) {
    addImageFit(pres, slide, img, { x: imgX, y: TOP, w: colW, h: imgH, fit: imgObj.fit });
  } else {
    imagePlaceholder(pres, slide, { x: imgX, y: TOP, w: colW, h: imgH }, imgObj.src);
  }
  if (caption) {
    slide.addText(caption, {
      x: imgX, y: TOP + imgH + 0.05, w: colW, h: 0.26,
      fontSize: theme.sizes.caption, fontFace: theme.fonts.body, italic: true,
      color: c.textMuted, align: "left", valign: "top",
    });
  }
  if (def.text) {
    slide.addText(def.text, {
      x: txtX, y: TOP, w: colW, h: 1.7,
      fontSize: theme.sizes.body, fontFace: theme.fonts.body,
      color: c.secondary, align: "left", valign: "top", lineSpacingMultiple: 1.25,
    });
  }
  if (def.bullets && def.bullets.length) {
    bulletList(slide, txtX, TOP + (def.text ? 1.9 : 0), colW, BOT - TOP - (def.text ? 1.9 : 0), def.bullets);
  }
  if (def.conclusion) {
    drawCalloutBar(slide, def.conclusion);
  }
  const notes = [def.title, def.text, ...(def.bullets || []), caption].filter(Boolean).join("\n");
  if (notes) slide.addNotes(notes);
}

/** 12.6 full_image — full-bleed image page; optional white title/caption on a translucent scrim */
function fullImageSlide(pres, slide, def) {
  const PW = 13.33;
  const PH = 7.5;
  const MX = theme.safe.xLeft;
  slide.background = { color: BG_DARK };
  const imgObj = typeof def.image === "string" ? { src: def.image } : def.image || {};
  const img = loadImageAsset(imgObj.src);
  if (img) {
    addImageFit(pres, slide, img, { x: 0, y: 0, w: PW, h: PH, fit: imgObj.fit });
  } else {
    // muted tone for the missing-image canvas: the template's own deep-blue overlay color
    slide.addShape("rect", {
      x: 0, y: 0, w: PW, h: PH,
      fill: { color: "003FA3" }, line: { type: "none" },
    });
    slide.addText("image unavailable: " + path.basename(String(imgObj.src || "")), {
      x: PW / 2 - 2.5, y: PH / 2 - 0.2, w: 5, h: 0.4,
      fontSize: theme.sizes.caption, fontFace: theme.fonts.body, italic: true,
      color: c.onDarkMuted, align: "center", valign: "middle",
    });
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
    if (title) {
      slide.addText(title, {
        x: MX, y: PH - 1.55, w: PW - 2 * MX, h: 0.75,
        fontSize: theme.sizes.h1, fontFace: theme.fonts.heading, bold: true,
        color: c.onDark, align: "left", valign: "top",
      });
    }
    if (caption) {
      slide.addText(caption, {
        x: MX, y: PH - 0.76, w: PW - 2 * MX, h: 0.3,
        fontSize: theme.sizes.body, fontFace: theme.fonts.body,
        color: c.onDarkMuted, align: "left", valign: "top",
      });
    }
    if (source) {
      slide.addText("Source: " + source, {
        x: MX, y: PH - 0.44, w: PW - 2 * MX, h: 0.26,
        fontSize: 9, fontFace: theme.fonts.body, italic: true,
        color: c.onDarkMuted, align: "left", valign: "top",
      });
    }
  }
  const notes = [title, caption].filter(Boolean).join("\n");
  if (notes) slide.addNotes(notes);
}

/** 13. closing — Thanks */
function renderClosing(pres, slide, def) {
  drawGeometricBlocks(slide, "closing");
  drawTencentLogo(slide, 0.6, 6.6, { size: 0.4 });
  // "Thanks" centered
  slide.addText("Thanks", {
    x: 0.5, y: 2.8, w: 8.5, h: 1.5,
    fontSize: theme.sizes.thanks, fontFace: theme.fonts.latin, bold: true,
    color: c.onDark, align: "left", valign: "middle",
  });
  // Subtitle
  if (def.tagline) {
    slide.addText(def.tagline, {
      x: 0.5, y: 4.5, w: 8.5, h: 0.4,
      fontSize: 16, fontFace: theme.fonts.heading,
      color: c.onDarkMuted, align: "left", valign: "middle",
    });
  }
  // Contact info
  if (def.contact) {
    slide.addText(def.contact, {
      x: 0.5, y: 5.0, w: 8.5, h: 0.4,
      fontSize: 12, fontFace: theme.fonts.body,
      color: c.onDarkMuted, align: "left", valign: "middle",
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
  pres.layout = "LAYOUT_WIDE";  // 13.33 × 7.5 in
  pres.title = (content.meta && content.meta.title) || "Tencent Presentation";
  pres.author = (content.meta && content.meta.author) || "Tencent";
  pres.company = "Tencent";

  const slides = (content.slides || []).filter((s) => RENDERERS[s.type]);
  const total = slides.length;

  for (let i = 0; i < slides.length; i++) {
    const def = { ...slides[i], _pageNo: i + 1, _total: total };
    const slide = pres.addSlide();
    RENDERERS[def.type](pres, slide, def);
  }

  const output = options.output || "tencent-output.pptx";
  await pres.writeFile({ fileName: output });
  return output;
}

module.exports = {
  createPresentation,
  theme,
  layouts: Object.keys(RENDERERS),
};
