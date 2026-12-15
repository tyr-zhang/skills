/**
 * Creative marketing template — PptxGenJS implementation
 *
 * Visual signature:
 *   - White background + bold four-color clash (coral/yellow/teal/purple) + ink-black text
 *   - Corner geometric collage motif (two-color triangles + dots) runs through the whole deck
 *   - Large-radius rounded cards (rectRadius 0.15) + circular icon containers
 *   - Suited for: brand marketing, campaign planning, creative proposals, social media retrospectives
 *
 * Entry: createPresentation(content, options)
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
    primary: "FF6B6B",       // coral (primary motif color)
    yellow: "FFD93D",        // bright yellow
    teal: "4ECDC4",          // teal
    purple: "6C5CE7",        // deep purple
    ink: "2D3436",           // ink black (text / dark blocks)
    coralSoft: "FFE3E3",     // coral soft background
    yellowSoft: "FFF6D6",    // yellow soft background
    tealSoft: "DFF7F5",      // teal soft background
    purpleSoft: "E8E4FB",    // purple soft background
    text: "2D3436",
    textSub: "5A6368",
    textMuted: "9AA3A9",
    line: "ECEFF1",
    bg: "FFFFFF",
    bgGrid: "FAFBFC",
  },
  fonts: {
    heading: "Microsoft YaHei",
    body: "Microsoft YaHei",
    number: "Microsoft YaHei",
    latin: "Inter",
  },
  sizes: {
    h1: 44,
    h2: 30,
    title: 24,
    cardTitle: 17,
    body: 14,
    caption: 11,
    sectionNum: 100,
    end: 72,
  },
  safe: {
    xLeft: 0.5,
    xRight: 12.8,
    contentYTop: 1.4,
    contentYBottom: 6.2,
    conclusionY: 6.3,
    footerY: 7.05,
  },
};

/* ============================================================
 * CARD_SCHEMES — four clash colors + soft backgrounds
 * ============================================================ */
const CARD_SCHEMES = {
  coral:  { bg: "FFE3E3", bar: "FF6B6B" },
  yellow: { bg: "FFF6D6", bar: "F5B70A" },
  teal:   { bg: "DFF7F5", bar: "2BB3AA" },
  purple: { bg: "E8E4FB", bar: "6C5CE7" },
  ink:    { bg: "2D3436", bar: "FFD93D" },  // special: ink bg with yellow text (high-contrast card)
};

const c = theme.colors;

/* ============================================================
 * Basic drawing
 * ============================================================ */

/** White background */
function drawBg(slide) {
  slide.background = { color: c.bg };
}

/** Section divider background: off-white + large dot decorations */
function drawGridBg(slide) {
  slide.background = { color: c.bgGrid };
}

/** Corner geometric collage (visual motif): top-right two-color triangles + dot cluster */
function drawCornerCollage(slide, opts = {}) {
  const scale = opts.scale || 1;
  // Large triangle (coral)
  slide.addShape("triangle", {
    x: 11.6, y: -0.7, w: 2.4 * scale, h: 2.4 * scale,
    fill: { color: c.primary }, line: { type: "none" },
    rotate: 180,
  });
  // Overlapping triangle (yellow)
  slide.addShape("triangle", {
    x: 12.6, y: -0.7, w: 1.5 * scale, h: 1.5 * scale,
    fill: { color: c.yellow }, line: { type: "none" },
    rotate: 180,
  });
  // Dot cluster (teal / purple / ink)
  slide.addShape("ellipse", {
    x: 11.1, y: 1.1, w: 0.3, h: 0.3,
    fill: { color: c.teal }, line: { type: "none" },
  });
  slide.addShape("ellipse", {
    x: 11.7, y: 1.7, w: 0.18, h: 0.18,
    fill: { color: c.purple }, line: { type: "none" },
  });
  slide.addShape("ellipse", {
    x: 11.35, y: 2.1, w: 0.12, h: 0.12,
    fill: { color: c.ink }, line: { type: "none" },
  });
}

/** Content page header: dot prefix + ink title + corner collage */
function drawContentHeader(slide, { title, pageNo, total, source }) {
  drawCornerCollage(slide, { scale: 0.7 });
  // Three-color dot prefix
  slide.addShape("ellipse", {
    x: 0.5, y: 0.42, w: 0.16, h: 0.16,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addShape("ellipse", {
    x: 0.7, y: 0.42, w: 0.16, h: 0.16,
    fill: { color: c.yellow }, line: { type: "none" },
  });
  slide.addShape("ellipse", {
    x: 0.9, y: 0.42, w: 0.16, h: 0.16,
    fill: { color: c.teal }, line: { type: "none" },
  });
  slide.addText(title || "", {
    x: 1.2, y: 0.28, w: 9.6, h: 0.65,
    fontSize: theme.sizes.title, fontFace: theme.fonts.heading,
    color: c.text, bold: true, align: "left", valign: "middle",
  });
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
  if (source) {
    slide.addText(`Source: ${source}`, {
      x: 0.5, y: 7.05, w: 8.0, h: 0.3,
      fontSize: 9, fontFace: theme.fonts.body,
      color: c.textMuted, italic: true, align: "left",
    });
  }
}

/** Brand wordmark: POP! (marketing flavor, demo placeholder) */
function drawBrandMark(slide, x, y, opts = {}) {
  const size = opts.size || 0.36;
  // Exclamation-mark shape: circle + vertical bar (coral)
  slide.addShape("ellipse", {
    x: x + size * 0.25, y: y + size * 0.6, w: size * 0.5, h: size * 0.5,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addShape("roundRect", {
    x: x + size * 0.3, y, w: size * 0.4, h: size * 0.5,
    fill: { color: c.primary }, line: { type: "none" },
    rectRadius: 0.05,
  });
  if (opts.withText !== false) {
    slide.addText("POP!", {
      x: x + size + 0.12, y, w: 1.4, h: size + 0.1,
      fontSize: size * 30, fontFace: theme.fonts.heading,
      color: c.text, bold: true, align: "left", valign: "middle",
    });
  }
}

/** Conclusion bar: large-radius clash-color bar */
function drawConclusionBar(slide, text, opts = {}) {
  const y = opts.y || theme.safe.conclusionY;
  const scheme = CARD_SCHEMES[opts.scheme || "coral"];
  slide.addShape("roundRect", {
    x: 0.5, y, w: 12.3, h: 0.58,
    fill: { color: scheme.bg },
    line: { type: "none" },
    rectRadius: 0.15,
  });
  // Left circular marker
  slide.addShape("ellipse", {
    x: 0.72, y: y + 0.15, w: 0.28, h: 0.28,
    fill: { color: scheme.bar }, line: { type: "none" },
  });
  slide.addText(text, {
    x: 1.15, y, w: 11.5, h: 0.58,
    fontSize: theme.sizes.body, fontFace: theme.fonts.heading,
    color: c.text, bold: true, align: "left", valign: "middle",
  });
}

/** Circular number badge (clash-color rotation) */
function drawNumberCircle(slide, x, y, num, opts = {}) {
  const d = opts.d || 0.55;
  const color = opts.color || c.primary;
  slide.addShape("ellipse", {
    x, y, w: d, h: d,
    fill: { color }, line: { type: "none" },
  });
  slide.addText(String(num), {
    x, y, w: d, h: d,
    fontSize: d * 34, fontFace: theme.fonts.heading,
    color: c.bg, bold: true, align: "center", valign: "middle",
  });
}

/** Circular icon container (soft clash background + dark glyph) */
function drawIconCircle(slide, cx, cy, d, schemeKey = "coral", iconChar = "") {
  const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.coral;
  const x = cx - d / 2;
  const y = cy - d / 2;
  slide.addShape("ellipse", {
    x, y, w: d, h: d,
    fill: { color: scheme.bg },
    line: { color: scheme.bar, width: 1 },
  });
  if (iconChar) {
    slide.addText(iconChar, {
      x, y, w: d, h: d,
      fontSize: d * 26, fontFace: theme.fonts.heading,
      color: scheme.bar, bold: true, align: "center", valign: "middle",
    });
  }
}

/* ============================================================
 * Common components
 * ============================================================ */

/** card_grid — large-radius rounded cards */
function cardGrid(slide, items, opts = {}) {
  const cols = opts.cols || Math.min(items.length, 3);
  const marginX = 0.5;
  const totalW = 12.3;
  const gap = 0.2;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = opts.cardH || 1.7;
  const y0 = opts.y || 1.45;
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = marginX + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const [title, desc, schemeKey = "coral"] = it;
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.coral;
    slide.addShape("roundRect", {
      x, y, w: cardW, h: cardH,
      fill: { color: scheme.bg },
      line: { type: "none" },
      rectRadius: 0.15,
    });
    // Top-left circular color chip
    slide.addShape("ellipse", {
      x: x + 0.22, y: y + 0.22, w: 0.22, h: 0.22,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    slide.addText(title, {
      x: x + 0.55, y: y + 0.16, w: cardW - 0.75, h: 0.45,
      fontSize: theme.sizes.cardTitle, fontFace: theme.fonts.heading,
      color: c.text, bold: true, align: "left", valign: "top",
    });
    slide.addText(desc, {
      x: x + 0.24, y: y + 0.7, w: cardW - 0.48, h: cardH - 0.82,
      fontSize: 12, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
  });
}

/** kpi_row */
function kpiRow(slide, items, opts = {}) {
  const y = opts.y || 6.35;
  const x0 = 0.5;
  const totalW = 12.3;
  const gap = 0.15;
  const cellW = (totalW - gap * (items.length - 1)) / items.length;
  const schemeKeys = ["coral", "yellow", "teal", "purple"];
  items.forEach((it, i) => {
    const [val, label, schemeKey] = it;
    const sk = schemeKey || schemeKeys[i % 4];
    const scheme = CARD_SCHEMES[sk] || CARD_SCHEMES.coral;
    const x = x0 + i * (cellW + gap);
    slide.addShape("roundRect", {
      x, y, w: cellW, h: 0.62,
      fill: { color: scheme.bg },
      line: { type: "none" },
      rectRadius: 0.15,
    });
    slide.addText(
      [
        { text: val, options: { fontSize: 17, bold: true, color: scheme.bar, fontFace: theme.fonts.heading } },
        { text: "  " + label, options: { fontSize: 11, color: c.text, fontFace: theme.fonts.body } },
      ],
      {
        x: x + 0.18, y, w: cellW - 0.36, h: 0.62,
        align: "left", valign: "middle",
      }
    );
  });
}

/** colorSwatchGrid */
function colorSwatchGrid(slide, items, opts = {}) {
  const cols = opts.cols || Math.min(items.length, 5);
  const marginX = 0.5;
  const totalW = 12.3;
  const gap = 0.18;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = opts.cardH || 1.45;
  const y0 = opts.y || 1.45;
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = marginX + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const mainFill = (it.bg || it.color || "FFFFFF").replace("#", "");
    slide.addShape("roundRect", {
      x, y, w: cardW, h: cardH,
      fill: { color: mainFill },
      line: { type: "none" },
      rectRadius: 0.15,
    });
    const lum =
      0.299 * parseInt(mainFill.slice(0, 2), 16) +
      0.587 * parseInt(mainFill.slice(2, 4), 16) +
      0.114 * parseInt(mainFill.slice(4, 6), 16);
    const textColor = lum > 150 ? c.text : "FFFFFF";
    const subColor = lum > 150 ? c.textSub : "ECEFF1";
    slide.addText(
      [
        { text: it.label || "", options: { fontSize: 11, bold: true, color: textColor, breakLine: true } },
        { text: (it.rgb || "") + "\n", options: { fontSize: 8.5, color: subColor } },
        { text: it.hex || "", options: { fontSize: 11, bold: true, color: textColor } },
      ],
      {
        x: x + 0.18, y: y + 0.14, w: cardW - 0.36, h: cardH - 0.24,
        align: "left", valign: "top", fontFace: theme.fonts.body,
      }
    );
  });
}

/** icon_grid — circular icons + large-radius cards */
function iconGrid(slide, items, opts = {}) {
  const cols = opts.cols || 4;
  const totalW = 12.3;
  const marginX = 0.5;
  const gap = 0.2;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = opts.cardH || 1.8;
  const y0 = opts.y || 1.45;
  const defaultSchemes = ["coral", "yellow", "teal", "purple"];
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = marginX + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const schemeKey = it.scheme || defaultSchemes[i % defaultSchemes.length];
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.coral;
    slide.addShape("roundRect", {
      x, y, w: cardW, h: cardH,
      fill: { color: c.bg },
      line: { color: c.line, width: 1 },
      rectRadius: 0.15,
    });
    drawIconCircle(slide, x + 0.58, y + cardH / 2, 0.75, schemeKey, it.icon || "");
    slide.addText(it.label || "", {
      x: x + 1.08, y: y + 0.24, w: cardW - 1.24, h: 0.42,
      fontSize: theme.sizes.cardTitle, fontFace: theme.fonts.heading,
      color: c.text, bold: true, align: "left", valign: "top",
    });
    slide.addText(it.desc || "", {
      x: x + 1.08, y: y + 0.68, w: cardW - 1.24, h: cardH - 0.82,
      fontSize: 10.5, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
  });
}

/** styled_table — ink header + colored dot row markers */
function styledTable(slide, def, opts = {}) {
  const y0 = opts.y || 1.45;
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
  const dots = [c.primary, c.yellow, c.teal, c.purple, c.primary, c.yellow];
  const rowH = def.row_h || 0.55;
  const headerH = 0.48;
  // Header row (ink, rounded)
  slide.addShape("roundRect", {
    x: x0, y: y0, w: totalW, h: headerH,
    fill: { color: c.ink }, line: { type: "none" },
    rectRadius: 0.1,
  });
  headers.forEach((h, i) => {
    slide.addText(String(h), {
      x: colX[i] + 0.15, y: y0, w: colW[i] - 0.3, h: headerH,
      fontSize: 12, fontFace: theme.fonts.heading, bold: true,
      color: c.yellow, align: aligns[i] || "L", valign: "middle",
    });
  });
  rows.forEach((row, ri) => {
    const ry = y0 + headerH + 0.08 + ri * rowH;
    if (ri % 2 === 1) {
      slide.addShape("roundRect", {
        x: x0, y: ry, w: totalW, h: rowH,
        fill: { color: c.bgGrid }, line: { type: "none" },
        rectRadius: 0.08,
      });
    }
    // Leading colored dot per row
    slide.addShape("ellipse", {
      x: x0 + 0.12, y: ry + rowH / 2 - 0.07, w: 0.14, h: 0.14,
      fill: { color: dots[ri % dots.length] }, line: { type: "none" },
    });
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
}

/** step_flow — rounded capsule steps */
function stepFlow(slide, items, opts = {}) {
  const y = opts.y || 2.6;
  const x0 = 0.5;
  const totalW = 12.3;
  const n = items.length;
  const gap = 0.16;
  const cellW = (totalW - gap * (n - 1)) / n;
  const schemeKeys = ["coral", "yellow", "teal", "purple"];
  items.forEach((it, i) => {
    let label, desc, schemeKey;
    if (it.length === 3) {
      [label, desc, schemeKey = "coral"] = it;
    } else {
      label = String(i + 1).padStart(2, "0");
      desc = it[0];
      schemeKey = it[1] || schemeKeys[i % 4];
    }
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.coral;
    const x = x0 + i * (cellW + gap);
    slide.addShape("roundRect", {
      x, y, w: cellW, h: 1.15,
      fill: { color: scheme.bg },
      line: { type: "none" },
      rectRadius: 0.15,
    });
    drawNumberCircle(slide, x + 0.18, y + 0.18, i + 1, { d: 0.4, color: scheme.bar });
    slide.addText(label, {
      x: x + 0.68, y: y + 0.16, w: cellW - 0.78, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: scheme.bar, align: "left", valign: "middle",
    });
    slide.addText(desc, {
      x: x + 0.18, y: y + 0.62, w: cellW - 0.36, h: 0.45,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
    if (i < n - 1) {
      slide.addText("→", {
        x: x + cellW + 0.0, y, w: gap + 0.1, h: 1.15,
        fontSize: 16, fontFace: theme.fonts.heading, bold: true,
        color: c.textMuted, align: "center", valign: "middle",
      });
    }
  });
}

/** bullet list */
function bulletList(slide, x, y, w, h, items, opts = {}) {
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

// meta.json color_scheme has no background_dark token; the html engine derives
// --c-bg-dark as background_dark || primary, so primary (FF6B6B) keeps exact bg parity
const BG_DARK = c.primary;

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

/** Muted placeholder box (large-radius rounded corners, creative motif) */
function imagePlaceholder(pres, slide, box, src) {
  slide.addShape("roundRect", {
    x: box.x, y: box.y, w: box.w, h: box.h,
    fill: { color: c.bgGrid }, line: { color: c.line, width: 1 },
    rectRadius: 0.15,
  });
  slide.addText("image unavailable: " + path.basename(String(src || "")), {
    x: box.x, y: box.y + box.h / 2 - 0.2, w: box.w, h: 0.4, margin: 0, align: "center",
    fontFace: theme.fonts.body, fontSize: theme.sizes.caption, italic: true, color: c.textMuted,
  });
}

/* ============================================================
 * 14 layout renderers
 * ============================================================ */

/** 1. Cover — airy white background + large corner collage + clash-color title block */
function renderCover(pres, slide, def) {
  drawBg(slide);
  // Large corner collage
  drawCornerCollage(slide, { scale: 1.4 });
  // Bottom-left accents (large teal circle + small purple circle)
  slide.addShape("ellipse", {
    x: -0.6, y: 5.9, w: 2.2, h: 2.2,
    fill: { color: c.teal }, line: { type: "none" },
  });
  slide.addShape("ellipse", {
    x: 1.7, y: 6.6, w: 0.7, h: 0.7,
    fill: { color: c.purple }, line: { type: "none" },
  });
  // Clash-color title block: yellow rounded block + ink title
  if (def.title) {
    slide.addShape("roundRect", {
      x: 0.8, y: 1.7, w: 9.8, h: 1.3,
      fill: { color: c.yellow },
      line: { type: "none" },
      rectRadius: 0.15,
    });
    slide.addText(def.title, {
      x: 1.15, y: 1.7, w: 9.1, h: 1.3,
      fontSize: theme.sizes.h1, fontFace: theme.fonts.heading,
      color: c.text, bold: true, align: "left", valign: "middle",
    });
  }
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 0.85, y: 3.25, w: 9.5, h: 0.55,
      fontSize: 20, fontFace: theme.fonts.heading,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
  if (def.date_version || def.date) {
    slide.addText(def.date_version || def.date, {
      x: 0.85, y: 3.85, w: 9.5, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: c.textMuted, align: "left", valign: "middle",
    });
  }
  if (def.tagline) {
    // Coral pill tag
    slide.addShape("roundRect", {
      x: 0.85, y: 4.5, w: 4.6, h: 0.5,
      fill: { color: c.coralSoft }, line: { type: "none" },
      rectRadius: 0.25,
    });
    slide.addText(def.tagline, {
      x: 1.05, y: 4.5, w: 4.3, h: 0.5,
      fontSize: 12, fontFace: theme.fonts.body,
      color: c.primary, bold: true, align: "center", valign: "middle",
    });
  }
  drawBrandMark(slide, 0.8, 0.5, { size: 0.4 });
}

/** 2. Agenda — circular clash-color numbers */
function renderAgenda(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title || "Contents",
    pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const items = def.items || [];
  const y0 = 1.5;
  const rowH = 0.68;
  const numColors = [c.primary, c.yellow, c.teal, c.purple];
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
    drawNumberCircle(slide, 0.7, y + 0.06, num, { d: 0.5, color: numColors[i % 4] });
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

/** 3. Section divider — clash-color large number + big dot decorations */
function renderSection(pres, slide, def) {
  drawGridBg(slide);
  drawCornerCollage(slide, { scale: 1.1 });
  // Large dot decorations (bottom-left)
  slide.addShape("ellipse", {
    x: 0.7, y: 5.3, w: 1.6, h: 1.6,
    fill: { color: c.yellowSoft }, line: { type: "none" },
  });
  slide.addShape("ellipse", {
    x: 1.5, y: 6.2, w: 0.6, h: 0.6,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addText(def.num || "01", {
    x: 0.8, y: 1.5, w: 3.2, h: 2.4,
    fontSize: theme.sizes.sectionNum, fontFace: theme.fonts.number,
    color: c.primary, bold: true, align: "left", valign: "top",
  });
  // Three-color dot string under the number
  slide.addShape("ellipse", { x: 0.95, y: 4.05, w: 0.22, h: 0.22, fill: { color: c.primary }, line: { type: "none" } });
  slide.addShape("ellipse", { x: 1.25, y: 4.05, w: 0.22, h: 0.22, fill: { color: c.yellow }, line: { type: "none" } });
  slide.addShape("ellipse", { x: 1.55, y: 4.05, w: 0.22, h: 0.22, fill: { color: c.teal }, line: { type: "none" } });
  slide.addText(def.title || "", {
    x: 3.8, y: 2.4, w: 8.6, h: 0.8,
    fontSize: 32, fontFace: theme.fonts.heading, bold: true,
    color: c.text, align: "left", valign: "middle",
  });
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 3.8, y: 3.25, w: 8.6, h: 0.5,
      fontSize: 16, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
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
}

/** 4. Generic content page */
function renderContent(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const blocks = def.blocks || [];
  let cursorY = 1.35;
  blocks.forEach((b) => {
    const blockH = b.h || 1.5;
    if (b.type === "bullets") {
      bulletList(slide, 0.6, cursorY, 12.1, blockH, b.items || []);
    } else if (b.type === "paragraph") {
      slide.addText(b.text || "", {
        x: 0.6, y: cursorY, w: 12.1, h: blockH,
        fontSize: theme.sizes.body, fontFace: theme.fonts.body,
        color: c.text, align: "left", valign: "top",
      });
    } else if (b.type === "kpi") {
      kpiRow(slide, b.items || [], { y: cursorY });
    } else if (b.type === "callout") {
      drawConclusionBar(slide, b.text || "", { y: cursorY, scheme: b.scheme || "coral" });
    } else if (b.type === "card_grid") {
      cardGrid(slide, b.items || [], { y: cursorY, cardH: b.cardH || 1.7, cols: b.cols });
    } else if (b.type === "color_grid") {
      colorSwatchGrid(slide, b.items || [], { y: cursorY, cardH: b.cardH || 1.45, cols: b.cols });
    } else if (b.type === "icon_grid") {
      iconGrid(slide, b.items || [], { y: cursorY, cardH: b.cardH || 1.8, cols: b.cols });
    } else if (b.type === "step_flow") {
      stepFlow(slide, b.items || [], { y: cursorY });
    }
    cursorY += blockH + 0.2;
  });
  if (def.conclusion) {
    drawConclusionBar(slide, def.conclusion);
  }
}

/** 5. Two column — dual clash-color cards */
function renderTwoColumn(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const left = def.left || {};
  const right = def.right || {};
  const colW = 5.95;
  const colH = 4.4;
  const y = 1.4;
  [left, right].forEach((col, i) => {
    const x = 0.5 + i * (colW + 0.4);
    const schemeKey = col.scheme || (i === 0 ? "teal" : "coral");
    const scheme = CARD_SCHEMES[schemeKey];
    slide.addShape("roundRect", {
      x, y, w: colW, h: colH,
      fill: { color: scheme.bg },
      line: { type: "none" },
      rectRadius: 0.15,
    });
    if (col.title) {
      slide.addText(col.title, {
        x: x + 0.3, y: y + 0.24, w: colW - 0.6, h: 0.5,
        fontSize: 18, fontFace: theme.fonts.heading, bold: true,
        color: scheme.bar, align: "left", valign: "middle",
      });
    }
    const innerY = y + 0.85;
    const innerH = colH - 0.95;
    if (col.bullets) {
      bulletList(slide, x + 0.3, innerY, colW - 0.6, innerH, col.bullets);
    } else if (col.items) {
      const itemH = innerH / col.items.length;
      col.items.forEach((it, j) => {
        const ity = innerY + j * itemH;
        slide.addText(
          typeof it === "string" ? it : it.text,
          {
            x: x + 0.3, y: ity, w: colW - 0.6, h: itemH,
            fontSize: 12, fontFace: theme.fonts.body,
            color: c.text, align: "left", valign: "top",
            bullet: { code: "25CF" },
          }
        );
      });
    } else if (col.text) {
      slide.addText(col.text, {
        x: x + 0.3, y: innerY, w: colW - 0.6, h: innerH,
        fontSize: theme.sizes.body, fontFace: theme.fonts.body,
        color: c.text, align: "left", valign: "top",
      });
    }
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 6. Three column cards */
function renderThreeColumn(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  cardGrid(slide, def.items || [], { y: 1.45, cardH: def.cardH || 3.9, cols: Math.min((def.items || []).length, 3) });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 7. data */
function renderData(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  styledTable(slide, def, { y: 1.45, x0: 0.5, totalW: 12.3 });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 8. KPI — large-radius clash-color cards */
function renderKpi(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const items = def.items || [];
  if (items.length === 0) return;
  const cols = Math.min(items.length, 4);
  const rows = Math.ceil(items.length / cols);
  const totalW = 12.3;
  const gap = 0.2;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = def.cardH || (rows === 1 ? 4.2 : 2.0);
  const y0 = 1.45;
  const schemeKeys = ["coral", "yellow", "teal", "purple"];
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = 0.5 + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const [value, label, change, schemeKey] = Array.isArray(it) ? it : [it.value, it.label, it.change, it.scheme];
    const sk = schemeKey || schemeKeys[i % 4];
    const scheme = CARD_SCHEMES[sk] || CARD_SCHEMES.coral;
    slide.addShape("roundRect", {
      x, y, w: cardW, h: cardH,
      fill: { color: scheme.bg },
      line: { type: "none" },
      rectRadius: 0.15,
    });
    // Decorative circle, top-right
    slide.addShape("ellipse", {
      x: x + cardW - 0.55, y: y + 0.18, w: 0.32, h: 0.32,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    slide.addText(value, {
      x: x + 0.24, y: y + 0.42, w: cardW - 0.48, h: cardH * 0.42,
      fontSize: cardH * 10.5, fontFace: theme.fonts.number, bold: true,
      color: scheme.bar, align: "left", valign: "middle",
    });
    slide.addText(label, {
      x: x + 0.24, y: y + cardH * 0.58, w: cardW - 0.48, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading,
      color: c.text, align: "left", valign: "top",
    });
    if (change) {
      slide.addText(change, {
        x: x + 0.24, y: y + cardH - 0.48, w: cardW - 0.48, h: 0.35,
        fontSize: 11, fontFace: theme.fonts.body, italic: true,
        color: c.textSub, align: "left", valign: "top",
      });
    }
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 9. timeline — dots alternating above/below */
function renderTimeline(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const items = def.items || [];
  if (items.length === 0) return;
  const yLine = 3.2;
  const x0 = 0.5;
  const totalW = 12.3;
  const gap = 0.18;
  const cellW = (totalW - gap * (items.length - 1)) / items.length;
  // Colored gradient segments (three segment colors)
  slide.addShape("line", {
    x: x0, y: yLine, w: totalW / 3, h: 0,
    line: { color: c.primary, width: 2.5 },
  });
  slide.addShape("line", {
    x: x0 + totalW / 3, y: yLine, w: totalW / 3, h: 0,
    line: { color: c.yellow, width: 2.5 },
  });
  slide.addShape("line", {
    x: x0 + (totalW * 2) / 3, y: yLine, w: totalW / 3, h: 0,
    line: { color: c.teal, width: 2.5 },
  });
  const nodeColors = [c.primary, c.yellow, c.teal, c.purple];
  items.forEach((it, i) => {
    let time, label, desc;
    if (Array.isArray(it)) {
      [time, label, desc = ""] = it;
    } else {
      time = it.time || "";
      label = it.label || it.title || "";
      desc = it.desc || it.description || "";
    }
    const nodeColor = it.color || nodeColors[i % 4];
    const cx = x0 + i * (cellW + gap) + cellW / 2;
    // Large dot node + white core
    slide.addShape("ellipse", {
      x: cx - 0.22, y: yLine - 0.22, w: 0.44, h: 0.44,
      fill: { color: nodeColor }, line: { color: c.bg, width: 2.5 },
    });
    slide.addText(time, {
      x: cx - cellW / 2, y: yLine - 1.0, w: cellW, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: nodeColor, align: "center", valign: "middle",
    });
    slide.addText(label, {
      x: cx - cellW / 2, y: yLine + 0.35, w: cellW, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: c.text, align: "center", valign: "middle",
    });
    slide.addText(desc, {
      x: cx - cellW / 2, y: yLine + 0.8, w: cellW, h: 1.0,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textSub, align: "center", valign: "top",
    });
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 10. Team — rounded cards + clash-color avatar rings */
function renderTeam(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const members = def.members || [];
  if (members.length === 0) return;
  const cols = Math.min(members.length, 4);
  const rows = Math.ceil(members.length / cols);
  const totalW = 12.3;
  const gap = 0.2;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = def.cardH || (rows === 1 ? 4.1 : 2.0);
  const y0 = 1.45;
  const schemeKeys = ["coral", "yellow", "teal", "purple"];
  members.forEach((m, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = 0.5 + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const [name, role, desc, schemeKey] = Array.isArray(m) ? m : [m.name, m.role, m.desc, m.scheme];
    const sk = schemeKey || schemeKeys[i % 4];
    const scheme = CARD_SCHEMES[sk] || CARD_SCHEMES.coral;
    slide.addShape("roundRect", {
      x, y, w: cardW, h: cardH,
      fill: { color: c.bg },
      line: { color: scheme.bg, width: 1.5 },
      rectRadius: 0.15,
    });
    const avatarD = 0.88;
    const ax = x + cardW / 2 - avatarD / 2;
    const ay = y + 0.28;
    slide.addShape("ellipse", {
      x: ax, y: ay, w: avatarD, h: avatarD,
      fill: { color: scheme.bg },
      line: { color: scheme.bar, width: 1.5 },
    });
    slide.addText((name || "?").charAt(0), {
      x: ax, y: ay, w: avatarD, h: avatarD,
      fontSize: avatarD * 30, fontFace: theme.fonts.heading, bold: true,
      color: scheme.bar, align: "center", valign: "middle",
    });
    slide.addText(name, {
      x: x + 0.1, y: ay + avatarD + 0.12, w: cardW - 0.2, h: 0.4,
      fontSize: 15, fontFace: theme.fonts.heading, bold: true,
      color: c.text, align: "center", valign: "middle",
    });
    if (role) {
      slide.addText(role, {
        x: x + 0.1, y: ay + avatarD + 0.52, w: cardW - 0.2, h: 0.35,
        fontSize: 12, fontFace: theme.fonts.body,
        color: scheme.bar, align: "center", valign: "middle",
      });
    }
    if (desc) {
      slide.addText(desc, {
        x: x + 0.15, y: ay + avatarD + 0.9, w: cardW - 0.3, h: cardH - avatarD - 1.25,
        fontSize: 11, fontFace: theme.fonts.body,
        color: c.textSub, align: "center", valign: "top",
      });
    }
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 11. comparison */
function renderComparison(pres, slide, def) {
  renderTwoColumn(pres, slide, def);
  if (def.arrow !== false) {
    const d = 0.72;
    const cx = 0.5 + 5.95 + 0.4 / 2;   // gap center
    const cy = 1.4 + 4.4 / 2;          // content-area vertical center
    slide.addShape("ellipse", {
      x: cx - d / 2, y: cy - d / 2, w: d, h: d,
      fill: { color: c.ink },
      line: { color: c.bg, width: 2.5 },
    });
    slide.addText("VS", {
      x: cx - d / 2, y: cy - d / 2, w: d, h: d,
      fontSize: 15, fontFace: theme.fonts.heading, bold: true, italic: true,
      color: c.yellow, align: "center", valign: "middle",
    });
  }
}

/** 11.5 chart */
const CHART_COLORS = ["FF6B6B", "FFD93D", "4ECDC4", "6C5CE7", "F5B70A", "2BB3AA", "2D3436"];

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
      y: 1.5,
      w: cw,
      h: ch.h || 4.5,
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
      opts.lineSize = 3;
      opts.lineSmooth = true;
      opts.lineDataSymbol = "circle";
      opts.lineDataSymbolSize = 8;
      if (ch.showValue) opts.showValue = true;
    }
    if (type === "bar") {
      opts.barGapWidthPct = ch.barGapWidthPct || 50;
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
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 12. Quote — large quotation mark + coral left block */
function renderQuote(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  slide.addShape("roundRect", {
    x: 0.6, y: 1.7, w: 0.5, h: 3.3,
    fill: { color: c.primary }, line: { type: "none" },
    rectRadius: 0.15,
  });
  slide.addText("\u201C", {
    x: 1.35, y: 1.5, w: 1.5, h: 1.5,
    fontSize: 96, fontFace: theme.fonts.heading, bold: true,
    color: c.yellow, align: "left", valign: "top",
  });
  slide.addText(def.quote || "", {
    x: 1.35, y: 2.4, w: 11.3, h: 2.4,
    fontSize: 22, fontFace: theme.fonts.heading,
    color: c.text, italic: true, align: "left", valign: "top",
  });
  if (def.author) {
    slide.addText(`— ${def.author}`, {
      x: 1.35, y: 5.0, w: 11.3, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
}

/** 13. Closing — ink background + clash-color Thanks */
function renderClosing(pres, slide, def) {
  slide.background = { color: c.ink };
  // Corner collage (mirrored: large yellow triangle)
  slide.addShape("triangle", {
    x: -0.8, y: 5.9, w: 2.6, h: 2.6,
    fill: { color: c.yellow }, line: { type: "none" },
  });
  slide.addShape("ellipse", {
    x: 11.9, y: 0.6, w: 1.1, h: 1.1,
    fill: { color: c.teal }, line: { type: "none" },
  });
  slide.addShape("ellipse", {
    x: 11.3, y: 1.5, w: 0.4, h: 0.4,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addText(def.text || "Thanks!", {
    x: 3.17, y: 2.9, w: 7, h: 1.5,
    fontSize: theme.sizes.end, fontFace: theme.fonts.heading,
    color: c.yellow, bold: true, align: "center", valign: "middle",
  });
  // Dot string (centered)
  slide.addShape("ellipse", { x: 5.85, y: 4.65, w: 0.2, h: 0.2, fill: { color: c.primary }, line: { type: "none" } });
  slide.addShape("ellipse", { x: 6.15, y: 4.65, w: 0.2, h: 0.2, fill: { color: c.yellow }, line: { type: "none" } });
  slide.addShape("ellipse", { x: 6.45, y: 4.65, w: 0.2, h: 0.2, fill: { color: c.teal }, line: { type: "none" } });
  slide.addShape("ellipse", { x: 6.75, y: 4.65, w: 0.2, h: 0.2, fill: { color: c.purple }, line: { type: "none" } });
  if (def.tagline) {
    slide.addText(def.tagline, {
      x: 4.5, y: 5.1, w: 4.33, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: "BFC6CA", align: "center", valign: "middle",
    });
  }
  if (def.contact) {
    slide.addText(def.contact, {
      x: 4.5, y: 5.6, w: 4.33, h: 0.4,
      fontSize: 12, fontFace: theme.fonts.body,
      color: c.teal, align: "center", valign: "middle",
    });
  }
  drawBrandMark(slide, 0.7, 6.7, { size: 0.34 });
}

/* ============================================================
 * Image slide builders (image_text / full_image)
 * ============================================================ */

/** 14. image_text — content page: one image column + one text column */
function imageTextSlide(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const PW = 13.33;
  const MX = theme.safe.xLeft;
  const TOP = theme.safe.contentYTop;
  const BOT = theme.safe.contentYBottom;
  const GAP = 0.4;
  const imgObj = typeof def.image === "string" ? { src: def.image } : def.image || {};
  const caption = imgObj.caption || "";
  const hasText = !!(def.text || (def.bullets && def.bullets.length));
  const colW = hasText ? (PW - 2 * MX - GAP) / 2 : PW - 2 * MX;
  // reserve caption row and conclusion clearance so they never collide
  const imgH = BOT - TOP - (caption ? 0.34 : 0) - (def.conclusion ? 0.55 : 0);
  const imgX = hasText ? (def.side === "left" ? MX : MX + colW + GAP) : MX;
  const txtX = def.side === "left" ? MX + colW + GAP : MX;
  const img = loadImageAsset(imgObj.src);
  if (img) {
    addImageFit(pres, slide, img, { x: imgX, y: TOP, w: colW, h: imgH, fit: imgObj.fit });
  } else {
    imagePlaceholder(pres, slide, { x: imgX, y: TOP, w: colW, h: imgH }, imgObj.src);
  }
  if (caption) {
    slide.addText(caption, {
      x: imgX, y: TOP + imgH + 0.06, w: colW, h: 0.26, margin: 0,
      fontFace: theme.fonts.body, fontSize: theme.sizes.caption, italic: true, color: c.textMuted,
    });
  }
  if (def.text) {
    slide.addText(def.text, {
      x: txtX, y: TOP, w: colW, h: 1.6, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: c.text, lineSpacingMultiple: 1.25,
    });
  }
  if (def.bullets && def.bullets.length) {
    bulletList(slide, txtX, TOP + (def.text ? 1.9 : 0), colW, BOT - TOP - (def.text ? 1.9 : 0), def.bullets);
  }
  if (def.conclusion) {
    drawConclusionBar(slide, def.conclusion); // conclusionY slot below contentYBottom; source renders via drawContentHeader footer
  }
  const notes = [def.title, def.text, ...(def.bullets || []), caption].filter(Boolean).join("\n");
  if (notes) slide.addNotes(notes);
}

/** 15. full_image — full-bleed photo page; optional white overlay on a scrim */
function fullImageSlide(pres, slide, def) {
  slide.background = { color: BG_DARK };
  const PW = 13.33;
  const PH = 7.5;
  const MX = theme.safe.xLeft;
  const imgObj = typeof def.image === "string" ? { src: def.image } : def.image || {};
  const img = loadImageAsset(imgObj.src);
  if (img) {
    addImageFit(pres, slide, img, { x: 0, y: 0, w: PW, h: PH, fit: imgObj.fit });
  } else {
    slide.addShape("rect", {
      x: 0, y: 0, w: PW, h: PH, fill: { color: c.ink }, line: { type: "none" },
    });
    slide.addText("image unavailable: " + path.basename(String(imgObj.src || "")), {
      x: PW / 2 - 2.5, y: PH / 2 - 0.2, w: 5, h: 0.4, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: theme.sizes.caption, italic: true, color: "BFC6CA",
    });
  }
  const title = def.title || "";
  const caption = def.caption || "";
  const source = def.source || "";
  const hasOverlay = !!(title || caption || source);
  if (hasOverlay) {
    // pptxgenjs has no gradient fills: two stacked translucent bands stand in for the html scrim
    slide.addShape("rect", {
      x: 0, y: PH * 0.42, w: PW, h: PH * 0.3, fill: { color: "000000", transparency: 72 }, line: { type: "none" },
    });
    slide.addShape("rect", {
      x: 0, y: PH * 0.72, w: PW, h: PH * 0.28, fill: { color: "000000", transparency: 42 }, line: { type: "none" },
    });
    if (title) {
      slide.addText(title, {
        x: MX, y: PH - 1.55, w: PW - 2 * MX, h: 0.75, margin: 0, valign: "top",
        fontFace: theme.fonts.heading, fontSize: theme.sizes.h1, bold: true, color: "FFFFFF",
      });
    }
    if (caption) {
      slide.addText(caption, {
        x: MX, y: PH - 0.76, w: PW - 2 * MX, h: 0.3, margin: 0,
        fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: "BFC6CA",
      });
    }
    if (source) {
      slide.addText("Source: " + source, {
        x: MX, y: PH - 0.44, w: PW - 2 * MX, h: 0.26, margin: 0, italic: true,
        fontFace: theme.fonts.body, fontSize: 9, color: "BFC6CA",
      });
    }
  }
  const notes = [title, caption].filter(Boolean).join("\n");
  if (notes) slide.addNotes(notes);
}

// ---------------------------------------------------------------------------
// Diagram + poster (declarative topology → deterministic solver).
// The solver is unit-agnostic: every constant is a fraction of the solver box,
// so the SAME math runs in the html engine (px) and here (inches).
// ---------------------------------------------------------------------------

const DIAGRAM = {
  laneFills: ["FFE3E3", "FFF6D6", "DFF7F5"], // CARD_SCHEMES coral/yellow/teal soft tints
  node: { fill: "FFFFFF", border: "FF6B6B", text: "2D3436",
          storeFill: "FFF6D6", storeBorder: "F5B70A",
          externalBorder: "9AA3A9", externalText: "9AA3A9",
          decisionFill: "FFF6D6", decisionBorder: "F5B70A" },
  edge: { color: "9AA3A9", label: "9AA3A9", width: 1.25 },
  poster: { band: "FF6B6B", bandText: "FFFFFF", divider: "FFD93D", footFill: "ECEFF1", footText: "9AA3A9" },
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
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const PW = 13.33;
  const MX = theme.safe.xLeft;
  const box = { x: MX, y: theme.safe.contentYTop, w: PW - 2 * MX, h: theme.safe.contentYBottom - theme.safe.contentYTop };
  const g = normalizeDiagram(def);
  const geom = g.layout === "layers" ? solveLayers(box, g.nodes, g.edges)
    : g.layout === "flow" ? solveFlow(box, g.nodes, g.edges)
    : solvePipeline(box, g.nodes, g.edges);
  if (g.layout === "layers") {
    geom.lanes.forEach((ln, i) => {
      slide.addShape("roundRect", { x: ln.x, y: ln.y, w: ln.w, h: ln.h, rectRadius: 0.15,
        fill: { color: DIAGRAM.laneFills[Math.min(i, DIAGRAM.laneFills.length - 1)] }, line: { type: "none" } });
    });
  }
  drawDiagramEdges(slide, geom, box, DIAGRAM);
  Object.values(geom.nodes).forEach((nd) => drawDiagramNode(pres, slide, nd, DIAGRAM));
  const notes = [def.title || "", ...geom.edges.filter((e) => e.label).map((e) => e.label)];
  Object.values(geom.nodes).forEach((nd) => notes.push(nd.label));
  const n = notes.filter(Boolean).join("\n");
  if (n) slide.addNotes(n);
  // source renders via drawContentHeader's source footer — no second source line here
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
      slide.addShape("roundRect", { x, y: box.y, w: cw, h: box.h, rectRadius: 0.15,
        fill: { color: c.bgGrid }, line: { color: c.line, width: 0.75 } });
      slide.addText(it[0], { x: x + 0.2, y: box.y + box.h * 0.08, w: cw - 0.4, h: box.h * 0.5, margin: 0,
        fontFace: theme.fonts.heading, fontSize: 24, bold: true, color: c.primary, valign: "top" });
      slide.addText(it[1] || "", { x: x + 0.2, y: box.y + box.h * 0.58, w: cw - 0.4, h: box.h * 0.3, margin: 0,
        fontFace: theme.fonts.body, fontSize: theme.sizes.caption, color: c.textSub, valign: "top" });
    });
  } else if (b.type === "bullets") {
    let items = b.items || [];
    if (items.length > 6) { warnBudget("bullet items"); items = items.slice(0, 6); }
    bulletList(slide, box.x + 0.08, box.y + 0.05, box.w - 0.16, box.h - 0.1, items);
  } else if (b.type === "text") {
    let text = String(b.text || "");
    if (text.length > 240) { warnBudget("text"); text = text.slice(0, 240); }
    slide.addText(text, { x: box.x, y: box.y, w: box.w, h: box.h, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: c.text, lineSpacingMultiple: 1.3 });
  } else if (b.type === "callout") {
    slide.addShape("rect", { x: box.x, y: box.y, w: box.w, h: box.h,
      fill: { color: c.primary, transparency: 86 }, line: { type: "none" } });
    slide.addShape("rect", { x: box.x, y: box.y, w: 0.06, h: box.h, fill: { color: c.primary }, line: { type: "none" } });
    slide.addText(b.text || "", { x: box.x + 0.2, y: box.y, w: box.w - 0.4, h: box.h, margin: 0, valign: "middle", bold: true,
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: c.primary });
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
  const PW = 13.33, PH = 7.5;
  const MX = theme.safe.xLeft;
  const BAND = 0.16 * PH, FOOT = 0.05 * PH;
  const P = DIAGRAM.poster;
  slide.addShape("rect", { x: 0, y: 0, w: PW, h: BAND, fill: { color: P.band }, line: { type: "none" } });
  slide.addText(def.title || "", { x: MX, y: 0.2, w: PW - 2 * MX - 3, h: 0.72, margin: 0, valign: "top",
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h1, bold: true, color: P.bandText });
  if (def.subtitle) slide.addText(def.subtitle, { x: MX + 0.02, y: 0.96, w: PW - 2 * MX - 3, h: 0.26, margin: 0,
    fontFace: theme.fonts.body, fontSize: 13, color: P.bandText });
  if (def.meta) slide.addText(def.meta, { x: PW - MX - 3.6, y: 0.62, w: 3.6, h: 0.3, margin: 0, align: "right",
    fontFace: theme.fonts.body, fontSize: 12, bold: true, color: P.divider });
  slide.addShape("rect", { x: 0, y: BAND, w: PW, h: 0.06, fill: { color: P.divider }, line: { type: "none" } });
  const m = (content && content.meta) || {};
  const footText = def.footer || m.footer || "";
  slide.addShape("rect", { x: 0, y: PH - FOOT, w: PW, h: FOOT, fill: { color: P.footFill }, line: { type: "none" } });
  if (footText) slide.addText(footText, { x: MX, y: PH - FOOT + 0.04, w: PW - 2 * MX, h: FOOT - 0.08, margin: 0, valign: "middle",
    fontFace: theme.fonts.body, fontSize: theme.sizes.caption, color: P.footText });
  const free = { x: 0.1, y: BAND + 0.1, w: PW - 0.2, h: PH - FOOT - 0.1 - (BAND + 0.1) };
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
  pres.layout = "LAYOUT_WIDE";
  pres.title = (content.meta && content.meta.title) || "POP! Creative Presentation";
  pres.author = (content.meta && content.meta.author) || "POP! Studio";
  pres.company = "POP! Studio";

  // A type this template does not implement renders as a plain content page (same rule in
// every template and in the HTML engine) — it must never be dropped silently.
  const slides = (content.slides || []).map((s) => (RENDERERS[s.type] ? s : { ...s, type: "content" }));
  const total = slides.length;

  for (let i = 0; i < slides.length; i++) {
    const def = { ...slides[i], _pageNo: i + 1, _total: total };
    const slide = pres.addSlide();
    RENDERERS[def.type](pres, slide, def);
  }

  const output = options.output || "creative-output.pptx";
  await pres.writeFile({ fileName: output });
  return output;
}

module.exports = {
  createPresentation,
  theme,
  layouts: Object.keys(RENDERERS),
};
