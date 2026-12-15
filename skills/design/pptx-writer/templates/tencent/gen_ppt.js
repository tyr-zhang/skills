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

/* ============================================================
 * Diagram + poster (declarative topology → deterministic solver).
 * The solver is unit-agnostic: every constant is a fraction of the solver box,
 * so the SAME math runs in the html engine (px) and here (inches).
 * ============================================================ */

// diagram/poster chrome tokens — light variant: lanes = the pale accent bgs
// (blue/cyan/green), nodes = white cards + Tencent blue borders, store = pale blue,
// decision = decorative yellow (FBAE40 family); poster = blue band + yellow divider
const DIAGRAM = {
  laneFills: ["DDE7F8", "E5F3F8", "EBF3DC"],
  node: { fill: "FFFFFF", border: "0052D9", text: "1A1A1A",
          storeFill: "DDE7F8", storeBorder: "0052D9",
          externalBorder: "97A4AD", externalText: "97A4AD",
          decisionFill: "FDEFD8", decisionBorder: "FBAE40" },
  edge: { color: "97A4AD", label: "97A4AD", width: 1.25 },
  poster: { band: "0052D9", bandText: "FFFFFF", divider: "FBAE40", footFill: "F5F5F5", footText: "97A4AD" },
};

function normalizeDiagram(def, forcedLayout) {
  const warn = (m) => console.warn("diagram: " + m);
  let layout = forcedLayout;
  if (!layout) {
    if (["layers", "pipeline", "flow"].includes(def.layout)) layout = def.layout;
    else { warn(`unknown layout "${def.layout || ""}", using pipeline`); layout = "pipeline"; }
  }
  const nodes = [];
  const seen = new Set();
  (def.nodes || []).forEach((n) => {
    if (!n || typeof n !== "object" || !n.id) { warn("node without id dropped"); return; }
    if (seen.has(n.id)) { warn(`duplicate node id "${n.id}", keeping first occurrence`); return; }
    seen.add(n.id);
    let kind = n.kind || "default";
    if (!["default", "store", "external", "decision"].includes(kind)) { warn(`unknown kind "${kind}", using default`); kind = "default"; }
    let lane = 0;
    if (n.lane !== undefined) {
      lane = Math.round(Number(n.lane));
      if (!Number.isFinite(lane)) { warn(`invalid lane on "${n.id}", using 0`); lane = 0; }
      else if (lane < 0) { warn(`lane ${lane} < 0, clamped to 0`); lane = 0; }
      else if (lane > 2) { warn(`lane ${lane} > 2, clamped to 2`); lane = 2; }
    }
    nodes.push({ id: String(n.id), label: String(n.label || ""), lane, kind });
  });
  const edges = [];
  (def.edges || []).forEach((e) => {
    if (!e || !e.from || !e.to) { warn("edge missing from/to, dropped"); return; }
    if (!seen.has(String(e.from)) || !seen.has(String(e.to))) { warn(`edge ${e.from}->${e.to} references unknown node, dropped`); return; }
    if (String(e.from) === String(e.to)) { warn(`self-edge on "${e.from}" dropped`); return; }
    edges.push({ from: String(e.from), to: String(e.to), label: e.label ? String(e.label) : "", style: e.style === "dashed" ? "dashed" : "solid" });
  });
  return { layout, nodes, edges };
}

function solveLayers(box, nodes, edges) {
  const bands = [...new Set(nodes.map((n) => n.lane))].sort((a, b) => a - b);
  const bandH = bands.length ? box.h / bands.length : box.h;
  const gap = 0.025 * box.w;
  const out = { nodes: {}, edges: [], lanes: [] };
  bands.forEach((laneVal, bi) => {
    const members = nodes.filter((n) => n.lane === laneVal);
    const bandY = box.y + bi * bandH;
    out.lanes.push({ x: box.x, y: bandY, w: box.w, h: bandH });
    const slot = members.length ? box.w / members.length : box.w;
    const nodeW = Math.min(slot - 2 * gap, 0.26 * box.w);
    const nodeH = Math.min(bandH - 2 * 0.08 * bandH, 0.30 * box.h);
    members.forEach((n, i) => {
      out.nodes[n.id] = { ...n, x: box.x + i * slot + (slot - nodeW) / 2, y: bandY + (bandH - nodeH) / 2, w: nodeW, h: nodeH };
    });
  });
  edges.forEach((e) => {
    const A = out.nodes[e.from], B = out.nodes[e.to];
    if (!A || !B) return;
    let segs, labelPos;
    if (A.lane !== B.lane) {
      const below = B.y > A.y;
      const p1 = { x: A.x + A.w / 2, y: below ? A.y + A.h : A.y };
      const p2 = { x: B.x + B.w / 2, y: below ? B.y : B.y + B.h };
      segs = [[p1.x, p1.y, p2.x, p2.y]];
      labelPos = { x: (p1.x + p2.x) / 2 + 0.012 * box.w, y: (p1.y + p2.y) / 2, anchor: "start" };
    } else {
      const l2r = A.x < B.x;
      const y = A.y + A.h / 2;
      segs = [[l2r ? A.x + A.w : A.x, y, l2r ? B.x : B.x + B.w, y]];
      labelPos = { x: (A.x + A.w / 2 + B.x + B.w / 2) / 2, y: y - 0.02 * box.h, anchor: "middle" };
    }
    out.edges.push({ ...e, segs, labelPos });
  });
  return out;
}

function solvePipeline(box, nodes, edges) {
  const main = nodes.filter((n) => n.lane !== 1);
  const byp = nodes.filter((n) => n.lane === 1);
  const out = { nodes: {}, edges: [], lanes: [] };
  const gap = 0.02 * box.w, nodeH = 0.24 * box.h;
  const rowMainY = box.y + (byp.length ? 0.66 : 0.5) * box.h;
  const rowBypY = box.y + 0.26 * box.h;
  const mslot = box.w / Math.max(main.length, 1);
  const mw = Math.min(mslot - 2 * gap, 0.26 * box.w);
  const mainIdx = new Map();
  main.forEach((n, i) => {
    mainIdx.set(n.id, i);
    out.nodes[n.id] = { ...n, x: box.x + i * mslot + (mslot - mw) / 2, y: rowMainY - nodeH / 2, w: mw, h: nodeH };
  });
  const bslot = box.w / Math.max(byp.length, 1);
  const bw = Math.min(bslot - 2 * gap, 0.26 * box.w);
  byp.forEach((n, i) => {
    out.nodes[n.id] = { ...n, x: box.x + i * bslot + (bslot - bw) / 2, y: rowBypY - nodeH / 2, w: bw, h: nodeH };
  });
  edges.forEach((e) => {
    const A = out.nodes[e.from], B = out.nodes[e.to];
    if (!A || !B) return;
    const aByp = A.lane === 1, bByp = B.lane === 1;
    let style = e.style, segs, labelPos;
    if (!aByp && !bByp) {
      const ia = mainIdx.get(e.from), ib = mainIdx.get(e.to);
      if (ia !== undefined && ib !== undefined && Math.abs(ia - ib) === 1) {
        const l2r = ia < ib;
        segs = [[l2r ? A.x + A.w : A.x, rowMainY, l2r ? B.x : B.x + B.w, rowMainY]];
        labelPos = { x: (A.x + A.w + B.x) / 2, y: rowMainY - nodeH / 2 - 0.055 * box.h, anchor: "middle" };
      } else {
        const underY = Math.min(rowMainY + nodeH / 2 + 0.08 * box.h, box.y + box.h - 0.02 * box.h);
        const xa = A.x + A.w / 2, xb = B.x + B.w / 2;
        segs = [[xa, A.y + A.h, xa, underY], [xa, underY, xb, underY], [xb, underY, xb, B.y + B.h]];
        labelPos = { x: (xa + xb) / 2, y: Math.min(underY + 0.02 * box.h, box.y + box.h - 0.04), anchor: "middle" };
      }
    } else if (aByp !== bByp) {
      if (aByp) segs = [[A.x + A.w / 2, A.y + A.h, B.x + B.w / 2, B.y]];
      else segs = [[B.x + B.w / 2, B.y + B.h, A.x + A.w / 2, A.y]];
      if (style !== "solid") style = "dashed"; // bypass edges default to dashed
      labelPos = { x: (segs[0][0] + segs[0][2]) / 2 + 0.012 * box.w, y: (segs[0][1] + segs[0][3]) / 2, anchor: "start" };
    } else {
      const l2r = A.x < B.x;
      const y = A.y + A.h / 2;
      segs = [[l2r ? A.x + A.w : A.x, y, l2r ? B.x : B.x + B.w, y]];
      labelPos = { x: (A.x + A.w / 2 + B.x + B.w / 2) / 2, y: y - 0.02 * box.h, anchor: "middle" };
    }
    out.edges.push({ from: e.from, to: e.to, label: e.label, style, segs, labelPos });
  });
  return out;
}

function solveFlow(box, nodes, edges) {
  const indeg = new Map(nodes.map((n) => [n.id, 0]));
  const adj = new Map(nodes.map((n) => [n.id, []]));
  edges.forEach((e) => { adj.get(e.from).push(e.to); indeg.set(e.to, indeg.get(e.to) + 1); });
  const level = new Map();
  const q = nodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id);
  q.forEach((id) => level.set(id, 0));
  let maxLevel = 0, processed = 0;
  while (q.length) {
    const id = q.shift();
    processed++;
    adj.get(id).forEach((to) => {
      const cand = level.get(id) + 1;
      if (!level.has(to) || cand > level.get(to)) level.set(to, cand);
      maxLevel = Math.max(maxLevel, level.get(to));
      indeg.set(to, indeg.get(to) - 1);
      if (indeg.get(to) === 0) q.push(to);
    });
  }
  if (processed < nodes.length) {
    console.warn("diagram: cycle detected in flow layout, linearizing leftover nodes");
    nodes.forEach((n) => { if (!level.has(n.id)) { level.set(n.id, maxLevel + 1); maxLevel = maxLevel + 1; } });
  }
  const L = maxLevel + 1;
  const colW = box.w / L;
  const out = { nodes: {}, edges: [], lanes: [] };
  const vGap = 0.05 * box.h;
  const levels = [];
  for (let j = 0; j < L; j++) levels.push(nodes.filter((n) => level.get(n.id) === j));
  levels.forEach((members, j) => {
    const m = members.length;
    if (!m) return;
    const nodeH = Math.min(0.20 * box.h, (0.9 * (box.h - (m - 1) * vGap)) / m);
    const stackH = m * nodeH + (m - 1) * vGap;
    const stackTop = box.y + (box.h - stackH) / 2;
    members.forEach((n, i) => {
      out.nodes[n.id] = { ...n, x: box.x + j * colW + colW * 0.08, y: stackTop + i * (nodeH + vGap), w: colW * 0.84, h: nodeH };
    });
  });
  const exitMap = new Map();
  nodes.filter((n) => n.kind === "decision").forEach((d) => {
    const outs = edges.filter((e) => e.from === d.id && out.nodes[e.to]);
    if (outs.length > 2) console.warn(`diagram: decision "${d.id}" has ${outs.length} outgoing edges; exits centered`);
    if (outs.length === 2) {
      const sorted = outs.slice().sort((a, b) => {
        const la = level.get(a.to) - level.get(b.to);
        if (la) return la;
        return out.nodes[a.to].y - out.nodes[b.to].y;
      });
      exitMap.set(d.id, sorted.map((e) => e.to));
    }
  });
  edges.forEach((e) => {
    const A = out.nodes[e.from], B = out.nodes[e.to];
    if (!A || !B) return;
    const jA = level.get(e.from), jB = level.get(e.to);
    let segs, labelPos;
    const exits = exitMap.get(e.from);
    const k = exits ? exits.indexOf(e.to) : -1;
    if (k >= 0) {
      const vx = A.x + A.w / 2;
      const vy = k === 0 ? A.y : A.y + A.h;
      const tCy = B.y + B.h / 2;
      segs = [[vx, vy, vx, tCy], [vx, tCy, B.x, tCy]];
      labelPos = { x: (vx + B.x) / 2, y: tCy - 0.02 * box.h, anchor: "middle" };
    } else if (jB === jA + 1 && Math.abs(A.y + A.h / 2 - (B.y + B.h / 2)) < 0.02 * box.h) {
      segs = [[A.x + A.w, A.y + A.h / 2, B.x, B.y + B.h / 2]];
      labelPos = { x: (A.x + A.w + B.x) / 2, y: A.y + A.h / 2 - 0.02 * box.h, anchor: "middle" };
    } else if (jB > jA) {
      const midX = (A.x + A.w + B.x) / 2;
      segs = [[A.x + A.w, A.y + A.h / 2, midX, A.y + A.h / 2], [midX, A.y + A.h / 2, midX, B.y + B.h / 2], [midX, B.y + B.h / 2, B.x, B.y + B.h / 2]];
      labelPos = { x: (A.x + A.w + midX) / 2, y: A.y + A.h / 2 - 0.02 * box.h, anchor: "middle" };
    } else {
      const lowY = Math.min(Math.max(A.y + A.h, B.y + B.h) + 0.05 * box.h, box.y + box.h - 0.02 * box.h);
      const xa = A.x + A.w / 2, xb = B.x + B.w / 2;
      segs = [[xa, A.y + A.h, xa, lowY], [xa, lowY, xb, lowY], [xb, lowY, xb, B.y + B.h]];
      labelPos = { x: (xa + xb) / 2, y: Math.min(lowY + 0.02 * box.h, box.y + box.h - 0.04), anchor: "middle" };
    }
    out.edges.push({ from: e.from, to: e.to, label: e.label, style: e.style, segs, labelPos });
  });
  return out;
}

function segLine(slide, x1, y1, x2, y2, o) {
  // the arrowhead lands on the TARGET corner: bounding box + flips keep
  // endArrowType on the (x2,y2) end regardless of direction
  slide.addShape("line", {
    x: Math.min(x1, x2), y: Math.min(y1, y2),
    w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
    flipH: x2 < x1, flipV: y2 < y1,
    line: { color: o.color, width: o.width, dashType: o.dashed ? "dash" : "solid",
            beginArrowType: "none", endArrowType: o.arrow ? "triangle" : "none" },
  });
}

function drawDiagramNode(pres, slide, nd, D) {
  const opts = { x: nd.x, y: nd.y, w: nd.w, h: nd.h };
  if (nd.kind === "store") {
    slide.addShape("can", { ...opts, fill: { color: D.node.storeFill }, line: { color: D.node.storeBorder, width: 1.25 } });
  } else if (nd.kind === "decision") {
    slide.addShape("diamond", { ...opts, fill: { color: D.node.decisionFill }, line: { color: D.node.decisionBorder, width: 1.25 } });
  } else if (nd.kind === "external") {
    slide.addShape("roundRect", { ...opts, rectRadius: 0.05, fill: { type: "none" },
      line: { color: D.node.externalBorder, width: 1.25, dashType: "dash" } });
  } else {
    slide.addShape("roundRect", { ...opts, rectRadius: 0.05, fill: { color: D.node.fill }, line: { color: D.node.border, width: 1.25 } });
  }
  const color = nd.kind === "external" ? D.node.externalText : D.node.text;
  slide.addText(nd.label, { ...opts, margin: 0.03, align: "center", valign: "middle",
    fontFace: theme.fonts.body, fontSize: theme.sizes.body, bold: true, color });
}

function drawDiagramEdges(slide, geom, box, D) {
  geom.edges.forEach((e) => {
    e.segs.forEach((s, i) => {
      segLine(slide, s[0], s[1], s[2], s[3], {
        color: D.edge.color, width: D.edge.width,
        dashed: e.style === "dashed", arrow: i === e.segs.length - 1,
      });
    });
    if (e.label) {
      slide.addText(e.label, {
        x: e.labelPos.anchor === "middle" ? e.labelPos.x - 0.7 : e.labelPos.x,
        y: e.labelPos.y - 0.12, w: 1.4, h: 0.22, margin: 0,
        align: e.labelPos.anchor === "middle" ? "center" : "left",
        fontFace: theme.fonts.body, fontSize: theme.sizes.caption, italic: true, color: D.edge.label,
      });
    }
  });
}

function diagramSlide(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total,
    kicker: def.kicker, source: def.source,
  });
  const g = normalizeDiagram(def);
  const MX = theme.safe.xLeft;
  const box = { x: MX, y: 1.7, w: 13.33 - 2 * MX, h: theme.safe.contentYBottom - 1.7 };
  const geom = g.layout === "layers" ? solveLayers(box, g.nodes, g.edges)
    : g.layout === "flow" ? solveFlow(box, g.nodes, g.edges)
    : solvePipeline(box, g.nodes, g.edges);
  if (g.layout === "layers") {
    geom.lanes.forEach((ln, i) => {
      slide.addShape("roundRect", { x: ln.x, y: ln.y, w: ln.w, h: ln.h, rectRadius: 0.07,
        fill: { color: DIAGRAM.laneFills[Math.min(i, DIAGRAM.laneFills.length - 1)] }, line: { type: "none" } });
    });
  }
  drawDiagramEdges(slide, geom, box, DIAGRAM);
  Object.values(geom.nodes).forEach((nd) => drawDiagramNode(pres, slide, nd, DIAGRAM));
  const notes = [def.title || "", ...geom.edges.filter((e) => e.label).map((e) => e.label)];
  Object.values(geom.nodes).forEach((nd) => notes.push(nd.label));
  const n = notes.filter(Boolean).join("\n");
  if (n) slide.addNotes(n);
}

function posterRegionBlock(pres, slide, b, box) {
  if (!b || !b.type) return;
  const warnBudget = (what) => console.warn(`poster: ${what} exceeds its region budget, trimming`);
  if (b.type === "kpi") {
    let items = b.items || [];
    if (items.length > 4) { warnBudget("kpi items"); items = items.slice(0, 4); }
    const n = Math.max(items.length, 1);
    const cw = (box.w - (n - 1) * 0.17) / n;
    items.forEach((it, i) => {
      const x = box.x + i * (cw + 0.17);
      slide.addShape("roundRect", { x, y: box.y, w: cw, h: box.h, rectRadius: 0.07,
        fill: { color: theme.accents.blue.bg }, line: { type: "none" } });
      slide.addText(it[0], { x: x + 0.2, y: box.y + box.h * 0.08, w: cw - 0.4, h: box.h * 0.5, margin: 0,
        fontFace: theme.fonts.heading, fontSize: 24, bold: true, color: c.primary, valign: "top" });
      slide.addText(it[1] || "", { x: x + 0.2, y: box.y + box.h * 0.58, w: cw - 0.4, h: box.h * 0.3, margin: 0,
        fontFace: theme.fonts.body, fontSize: 10.5, color: c.textSub, valign: "top" });
    });
  } else if (b.type === "bullets") {
    let items = b.items || [];
    if (items.length > 6) { warnBudget("bullet items"); items = items.slice(0, 6); }
    bulletList(slide, box.x + 0.08, box.y + 0.05, box.w - 0.16, box.h - 0.1, items);
  } else if (b.type === "text") {
    let text = String(b.text || "");
    if (text.length > 240) { warnBudget("text"); text = text.slice(0, 240); }
    slide.addText(text, { x: box.x, y: box.y, w: box.w, h: box.h, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: 12, color: c.secondary, lineSpacingMultiple: 1.3 });
  } else if (b.type === "callout") {
    const accent = theme.accents[b.scheme] || theme.accents.blue;
    slide.addShape("rect", { x: box.x, y: box.y, w: box.w, h: box.h,
      fill: { color: accent.bg }, line: { type: "none" } });
    slide.addShape("rect", { x: box.x, y: box.y, w: 0.06, h: box.h, fill: { color: accent.fill }, line: { type: "none" } });
    slide.addText(b.text || "", { x: box.x + 0.2, y: box.y, w: box.w - 0.4, h: box.h, margin: 0, valign: "middle", bold: true,
      fontFace: theme.fonts.body, fontSize: 13, color: accent.fill });
  } else if (b.type === "pipeline") {
    const g = normalizeDiagram(b, "pipeline");
    if (g.nodes.length > 4) { warnBudget("pipeline nodes"); g.nodes = g.nodes.slice(0, 4); }
    const geom = solvePipeline({ x: box.x, y: box.y, w: box.w, h: box.h }, g.nodes, g.edges);
    drawDiagramEdges(slide, geom, box, DIAGRAM);
    Object.values(geom.nodes).forEach((nd) => drawDiagramNode(pres, slide, nd, DIAGRAM));
  } else if (b.type === "image") {
    const imgObj = typeof b.src === "string" ? { src: b.src, fit: b.fit, caption: b.caption } : b.src || {};
    const caption = imgObj.caption || "";
    const ih = box.h - (caption ? 0.28 : 0);
    const img = loadImageAsset(imgObj.src);
    if (img) addImageFit(pres, slide, img, { x: box.x, y: box.y, w: box.w, h: ih, fit: imgObj.fit });
    else imagePlaceholder(pres, slide, { x: box.x, y: box.y, w: box.w, h: ih }, imgObj.src);
    if (caption) slide.addText(caption, { x: box.x, y: box.y + ih + 0.04, w: box.w, h: 0.22, margin: 0,
      fontFace: theme.fonts.body, fontSize: theme.sizes.caption, italic: true, color: c.textMuted });
  }
}

function posterSlide(pres, slide, def, content) {
  // no drawBg / drawContentHeader / page number: the band + footer strip are the whole chrome
  const PW = 13.33, PH = 7.5, MX = theme.safe.xLeft;
  const BAND = 0.16 * PH, FOOT = 0.05 * PH;
  const P = DIAGRAM.poster;
  slide.addShape("rect", { x: 0, y: 0, w: PW, h: BAND, fill: { color: P.band }, line: { type: "none" } });
  slide.addText(def.title || "", { x: MX, y: 0.14, w: PW - 2 * MX - 3, h: 0.62, margin: 0, valign: "top",
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h1, bold: true, color: P.bandText });
  if (def.subtitle) slide.addText(def.subtitle, { x: MX + 0.02, y: 0.82, w: PW - 2 * MX - 3, h: 0.3, margin: 0,
    fontFace: theme.fonts.body, fontSize: 13, color: P.bandText });
  if (def.meta) slide.addText(def.meta, { x: PW - MX - 3.6, y: 0.5, w: 3.6, h: 0.3, margin: 0, align: "right",
    fontFace: theme.fonts.body, fontSize: 12, bold: true, color: P.divider });
  slide.addShape("rect", { x: 0, y: BAND, w: PW, h: 0.06, fill: { color: P.divider }, line: { type: "none" } });
  const m = (content && content.meta) || {};
  const footText = def.footer || m.footer || "";
  slide.addShape("rect", { x: 0, y: PH - FOOT, w: PW, h: FOOT, fill: { color: P.footFill }, line: { type: "none" } });
  if (footText) slide.addText(footText, { x: MX, y: PH - FOOT + 0.04, w: PW - 2 * MX, h: FOOT - 0.08, margin: 0, valign: "middle",
    fontFace: theme.fonts.body, fontSize: 9.5, color: P.footText });
  const free = { x: 0.08, y: BAND + 0.1, w: PW - 0.16, h: PH - FOOT - 0.1 - (BAND + 0.1) };
  let regionCount = 0;
  (def.regions || []).forEach((r) => {
    if (regionCount >= 6) { console.warn("poster: more than 6 regions, extra dropped"); return; }
    regionCount++;
    let rx = (Number(r.x) || 0) * PW, ry = (Number(r.y) || 0) * PH;
    let rw = (Number(r.w) || 0) * PW, rh = (Number(r.h) || 0) * PH;
    if (ry < free.y) { console.warn("poster: region reaches into the header band, clamped"); rh -= free.y - ry; ry = free.y; }
    if (ry + rh > free.y + free.h) { console.warn("poster: region reaches into the footer strip, clamped"); rh = free.y + free.h - ry; }
    if (rx < free.x) rx = free.x;
    if (rx + rw > free.x + free.w) rw = free.x + free.w - rx;
    posterRegionBlock(pres, slide, r.block, { x: rx, y: ry, w: rw, h: rh });
  });
  const notes = [def.title || "", def.subtitle || ""];
  (def.regions || []).forEach((r) => {
    if (!r.block) return;
    if (["bullets", "text", "callout"].includes(r.block.type)) notes.push(r.block.text || (r.block.items || []).join(" "));
    else if (r.block.type === "kpi") (r.block.items || []).forEach((it) => notes.push((it[0] || "") + " " + (it[1] || "")));
  });
  const n = notes.filter(Boolean).join("\n");
  if (n) slide.addNotes(n);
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
  diagram: diagramSlide,
  poster: posterSlide,
  closing: renderClosing,
};

async function createPresentation(content, options = {}) {
  CONTENT_DIR = options.contentDir || process.cwd();
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE";  // 13.33 × 7.5 in
  pres.title = (content.meta && content.meta.title) || "Tencent Presentation";
  pres.author = (content.meta && content.meta.author) || "Tencent";
  pres.company = "Tencent";

  // A type this template does not implement renders as a plain content page (same rule in
// every template and in the HTML engine) — it must never be dropped silently.
  const slides = (content.slides || []).map((s) => (RENDERERS[s.type] ? s : { ...s, type: "content" }));
  const total = slides.length;

  for (let i = 0; i < slides.length; i++) {
    const def = { ...slides[i], _pageNo: i + 1, _total: total };
    const slide = pres.addSlide();
    RENDERERS[def.type](pres, slide, def, content);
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
