/**
 * Dark-Tech dark tech-style template — PptxGenJS implementation
 *
 * Visual signature:
 *   - deep blue-black background throughout (0B1220) + top neon band (cyan→purple dual-color strip)
 *   - cards = dark panels (141E30) + neon top bar/stroke
 *   - square icon containers + Unicode geometric characters
 *   - best for: product launches, AI/tech solution proposals, data-dashboard style reports
 *
 * Entry: createPresentation(content, options)
 *   - content: standard pptx-writer content JSON (see references/content-schema.md)
 *   - options.output: output file path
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
    primary: "22D3EE",       // neon cyan (band/large numbers/primary graphic color)
    primaryDeep: "06B6D4",   // deep cyan (gradient tail)
    secondary: "8B5CF6",     // neon purple (band right half/secondary graphic color)
    blue: "3B82F6",          // bright blue
    green: "34D399",         // fluorescent green (positive marker)
    red: "F87171",           // neon red (warning)
    amber: "F59E0B",         // amber (labels)
    pink: "F472B6",          // neon pink (accent)
    text: "F8FAFC",          // primary text (near-white)
    textSub: "CBD5E1",       // secondary text
    textMuted: "8CA0B8",     // muted text/labels
    line: "263650",          // divider (dark)
    bg: "0B1220",            // main background (deep blue-black)
    bgPanel: "141E30",       // card panel
    bgPanelAlt: "1B2740",    // alt panel/zebra stripe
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
 * CARD_SCHEMES — dark panels + neon top bar
 * ============================================================ */
const CARD_SCHEMES = {
  cyan:   { bg: "0F2733", bar: "22D3EE", title: "22D3EE" },
  purple: { bg: "1D1735", bar: "8B5CF6", title: "8B5CF6" },
  blue:   { bg: "122240", bar: "3B82F6", title: "3B82F6" },
  green:  { bg: "0F2B22", bar: "34D399", title: "34D399" },
  red:    { bg: "331818", bar: "F87171", title: "F87171" },
  amber:  { bg: "332710", bar: "F59E0B", title: "F59E0B" },
  pink:   { bg: "331428", bar: "F472B6", title: "F472B6" },
  // slate is a low-saturation auxiliary color; its bar lacks contrast on the dark background, so titles use light gray instead
  slate:  { bg: "141E30", bar: "8CA0B8", title: "E2E8F0" },
};

const c = theme.colors;

// full_image page background — must match meta.json color_scheme.background_dark exactly
// (deck parity gate vs the html engine, which derives it from meta.json)
const BG_DARK = "0B1220";

/* ============================================================
 * Basic drawing
 * ============================================================ */

/** Dark background */
function drawBg(slide) {
  slide.background = { color: c.bg };
}

/** Section divider background: dark base + faint grid */
function drawGridBg(slide) {
  slide.background = { color: c.bg };
  const stepX = 13.33 / 24;
  const stepY = 7.5 / 14;
  for (let i = 1; i < 24; i++) {
    slide.addShape("line", {
      x: i * stepX, y: 0, w: 0, h: 7.5,
      line: { color: "121C2E", width: 0.25 },
    });
  }
  for (let j = 1; j < 14; j++) {
    slide.addShape("line", {
      x: 0, y: j * stepY, w: 13.33, h: 0,
      line: { color: "121C2E", width: 0.25 },
    });
  }
}

/** Neon band: cyan left half + purple right half (spans the top of every page; visual motif) */
function drawNeonBand(slide) {
  slide.addShape("rect", {
    x: 0, y: 0, w: 6.665, h: 0.06,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addShape("rect", {
    x: 6.665, y: 0, w: 6.665, h: 0.06,
    fill: { color: c.secondary }, line: { type: "none" },
  });
}

/** Common content-page header: band + white title + wordmark top-right + page number bottom-right */
function drawContentHeader(slide, { title, pageNo, total, source }) {
  drawNeonBand(slide);
  // cyan square before the title
  slide.addShape("rect", {
    x: 0.4, y: 0.38, w: 0.14, h: 0.44,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addText(title || "", {
    x: 0.68, y: 0.3, w: 9.6, h: 0.65,
    fontSize: theme.sizes.title, fontFace: theme.fonts.heading,
    color: c.text, bold: true, align: "left", valign: "middle",
  });
  drawBrandMark(slide, 11.4, 0.4, { size: 0.34, withText: true });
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
  slide.addShape("line", {
    x: 0.4, y: 1.05, w: 12.53, h: 0,
    line: { color: c.line, width: 0.5 },
  });
  if (source) {
    slide.addText(`Source: ${source}`, {
      x: 0.4, y: 7.05, w: 8.0, h: 0.3,
      fontSize: 9, fontFace: theme.fonts.body,
      color: c.textMuted, italic: true, align: "left",
    });
  }
}

/** Brand wordmark: diamond symbol + NEXA (demo wordmark, replace per brand) */
function drawBrandMark(slide, x, y, opts = {}) {
  const size = opts.size || 0.34;
  const withText = opts.withText !== false;
  slide.addShape("diamond", {
    x, y, w: size, h: size,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addShape("diamond", {
    x: x + size * 0.28, y: y + size * 0.28, w: size * 0.44, h: size * 0.44,
    fill: { color: c.bg }, line: { type: "none" },
  });
  if (withText) {
    slide.addText("NEXA", {
      x: x + size + 0.1, y, w: 1.6, h: size,
      fontSize: size * 30, fontFace: theme.fonts.heading,
      color: c.text, bold: true, align: "left", valign: "middle",
    });
  }
}

/** Conclusion bar: dark panel + neon left bar + white text */
function drawConclusionBar(slide, text, opts = {}) {
  const y = opts.y || theme.safe.conclusionY;
  const scheme = CARD_SCHEMES[opts.scheme || "green"];
  slide.addShape("rect", {
    x: 0.5, y, w: 12.3, h: 0.55,
    fill: { color: scheme.bg },
    line: { color: scheme.bar, width: 0.5 },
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

/** Square number block + digit (neon outline style) */
function drawNumberBlock(slide, x, y, num, opts = {}) {
  const d = opts.d || 0.5;
  slide.addShape("rect", {
    x, y, w: d, h: d,
    fill: { color: c.bgPanelAlt },
    line: { color: opts.color || c.primary, width: 1 },
  });
  slide.addText(String(num), {
    x, y, w: d, h: d,
    fontSize: d * 30, fontFace: theme.fonts.heading,
    color: opts.color || c.primary, bold: true, align: "center", valign: "middle",
  });
}

/** Square icon container (neon border + geometric character) */
function drawIconSquare(slide, cx, cy, d, schemeKey = "cyan", iconChar = "") {
  const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.cyan;
  const x = cx - d / 2;
  const y = cy - d / 2;
  slide.addShape("rect", {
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

/** card_grid — dark panel card grid */
function cardGrid(slide, items, opts = {}) {
  const cols = opts.cols || Math.min(items.length, 3);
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
    const [title, desc, schemeKey = "cyan"] = it;
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.cyan;
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: scheme.bg },
      line: { color: c.line, width: 0.5 },
    });
    slide.addShape("rect", {
      x, y, w: cardW, h: 0.05,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    slide.addText(title, {
      x: x + 0.2, y: y + 0.18, w: cardW - 0.4, h: 0.45,
      fontSize: theme.sizes.cardTitle, fontFace: theme.fonts.heading,
      color: c.text, bold: true, align: "left", valign: "top",
    });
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
    const [val, label, schemeKey = "cyan"] = it;
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.cyan;
    const x = x0 + i * (cellW + gap);
    slide.addShape("rect", {
      x, y, w: cellW, h: 0.6,
      fill: { color: scheme.bg },
      line: { color: scheme.bar, width: 0.5 },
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

/** colorSwatchGrid — color swatch display grid */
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
    const mainFill = (it.bg || it.color || "141E30").replace("#", "");
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: mainFill },
      line: { color: c.line, width: 0.5 },
    });
    if (it.bg && it.color) {
      slide.addShape("rect", {
        x, y, w: cardW, h: 0.18,
        fill: { color: it.color.replace("#", "") }, line: { type: "none" },
      });
    }
    const lum =
      0.299 * parseInt(mainFill.slice(0, 2), 16) +
      0.587 * parseInt(mainFill.slice(2, 4), 16) +
      0.114 * parseInt(mainFill.slice(4, 6), 16);
    const textColor = lum > 150 ? "1E293B" : c.text;
    const subColor = lum > 150 ? "475569" : c.textSub;
    const hasBar = !!(it.bg && it.color);
    slide.addText(
      [
        { text: it.label || "", options: { fontSize: 11, bold: true, color: textColor, breakLine: true } },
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

/** icon_grid — square neon icon grid */
function iconGrid(slide, items, opts = {}) {
  const cols = opts.cols || 4;
  const totalW = 12.5;
  const marginX = 0.4;
  const gap = 0.15;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = opts.cardH || 1.7;
  const y0 = opts.y || 1.3;
  const defaultSchemes = ["cyan", "purple", "blue", "green", "red", "amber", "pink"];
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = marginX + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const schemeKey = it.scheme || defaultSchemes[i % defaultSchemes.length];
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.cyan;
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: c.bgPanel },
      line: { color: c.line, width: 0.5 },
    });
    drawIconSquare(slide, x + 0.55, y + cardH / 2, 0.72, schemeKey, it.icon || "");
    slide.addText(it.label || "", {
      x: x + 1.05, y: y + 0.22, w: cardW - 1.2, h: 0.4,
      fontSize: theme.sizes.cardTitle, fontFace: theme.fonts.heading,
      color: c.text, bold: true, align: "left", valign: "top",
    });
    slide.addText(it.desc || "", {
      x: x + 1.05, y: y + 0.62, w: cardW - 1.2, h: cardH - 0.75,
      fontSize: 10.5, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
  });
}

/** styled_table — dark panel header + zebra stripes + neon left bar */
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
  slide.addShape("rect", {
    x: x0, y: y0, w: totalW, h: headerH,
    fill: { color: "1E2A44" }, line: { type: "none" },
  });
  headers.forEach((h, i) => {
    slide.addText(String(h), {
      x: colX[i] + 0.15, y: y0, w: colW[i] - 0.3, h: headerH,
      fontSize: 12, fontFace: theme.fonts.heading, bold: true,
      color: c.text, align: aligns[i] || "L", valign: "middle",
    });
  });
  rows.forEach((row, ri) => {
    const ry = y0 + headerH + ri * rowH;
    if (ri % 2 === 1) {
      slide.addShape("rect", {
        x: x0, y: ry, w: totalW, h: rowH,
        fill: { color: "0F1828" }, line: { type: "none" },
      });
    }
    slide.addShape("rect", {
      x: x0, y: ry, w: 0.06, h: rowH,
      fill: { color: accents[ri] || c.primary }, line: { type: "none" },
    });
    slide.addShape("line", {
      x: x0, y: ry + rowH, w: totalW, h: 0,
      line: { color: c.line, width: 0.5 },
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
  slide.addShape("line", {
    x: x0, y: y0 + headerH, w: totalW, h: 0,
    line: { color: "1E2A44", width: 0.75 },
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
      [label, desc, schemeKey = "cyan"] = it;
    } else {
      label = String(i + 1).padStart(2, "0");
      desc = it[0];
      schemeKey = it[1] || "cyan";
    }
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.cyan;
    const x = x0 + i * (cellW + gap);
    slide.addShape("rect", {
      x, y, w: cellW, h: 1.1,
      fill: { color: c.bgPanel },
      line: { color: scheme.bar, width: 1 },
    });
    drawNumberBlock(slide, x + 0.18, y + 0.18, i + 1, { d: 0.4, color: scheme.bar });
    slide.addText(label, {
      x: x + 0.68, y: y + 0.15, w: cellW - 0.78, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: scheme.bar, align: "left", valign: "middle",
    });
    slide.addText(desc, {
      x: x + 0.15, y: y + 0.6, w: cellW - 0.3, h: 0.45,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
    if (i < n - 1) {
      slide.addText(">", {
        x: x + cellW + 0.02, y, w: gap + 0.06, h: 1.1,
        fontSize: 18, fontFace: theme.fonts.heading, bold: true,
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
    bullet: { code: "25B8" },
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
    fill: { color: c.bgPanel }, line: { color: c.line, width: 0.75 },
  });
  slide.addText("image unavailable: " + path.basename(String(src || "")), {
    x: box.x, y: box.y + box.h / 2 - 0.2, w: box.w, h: 0.4, margin: 0, align: "center",
    fontFace: theme.fonts.body, fontSize: theme.sizes.caption, italic: true, color: c.textMuted,
  });
}

/* ============================================================
 * Layout functions
 * ============================================================ */

/** 1. Cover — dark base + band + glowing geometric decor */
function renderCover(pres, slide, def) {
  drawBg(slide);
  drawNeonBand(slide);
  // neon geometric decoration cluster at bottom-right (cyan/purple diamonds + cyan ring + blue square)
  slide.addShape("diamond", {
    x: 10.6, y: 4.6, w: 1.6, h: 1.6,
    fill: { color: c.secondary }, line: { type: "none" },
  });
  slide.addShape("diamond", {
    x: 11.6, y: 5.6, w: 0.9, h: 0.9,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addShape("ellipse", {
    x: 9.9, y: 5.9, w: 1.0, h: 1.0,
    fill: { color: c.bg },
    line: { color: c.primary, width: 1.5 },
  });
  slide.addShape("rect", {
    x: 11.9, y: 4.3, w: 0.55, h: 0.55,
    fill: { color: c.blue }, line: { type: "none" },
  });
  // main title (white, preceded by a cyan highlight block)
  slide.addShape("rect", {
    x: 0.6, y: 1.95, w: 0.16, h: 0.85,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addText(def.title || "", {
    x: 0.95, y: 1.85, w: 9.2, h: 0.95,
    fontSize: theme.sizes.h1, fontFace: theme.fonts.heading,
    color: c.text, bold: true, align: "left", valign: "middle",
  });
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 0.95, y: 2.9, w: 9.2, h: 0.55,
      fontSize: 20, fontFace: theme.fonts.heading,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
  if (def.date_version || def.date) {
    slide.addText(def.date_version || def.date, {
      x: 0.95, y: 3.5, w: 9.2, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: c.textMuted, align: "left", valign: "middle",
    });
  }
  if (def.tagline) {
    slide.addText(def.tagline, {
      x: 0.95, y: 4.55, w: 9.2, h: 0.4,
      fontSize: 12, fontFace: theme.fonts.body, italic: true,
      color: c.primary, align: "left", valign: "middle",
    });
  }
  drawBrandMark(slide, 0.6, 0.5, { size: 0.4, withText: true });
}

/** 2. Agenda */
function renderAgenda(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title || "Contents",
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
    drawNumberBlock(slide, 0.7, y + 0.06, num, { d: 0.48, color: i % 2 === 0 ? c.primary : c.secondary });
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
  drawNeonBand(slide);
  slide.addText(def.num || "01", {
    x: 0.6, y: 1.5, w: 3.0, h: 2.5,
    fontSize: theme.sizes.sectionNum, fontFace: theme.fonts.number,
    color: c.primary, bold: true, align: "left", valign: "top",
  });
  slide.addText(def.title || "", {
    x: 3.6, y: 2.4, w: 9.0, h: 0.8,
    fontSize: 32, fontFace: theme.fonts.heading, bold: true,
    color: c.text, align: "left", valign: "middle",
  });
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 3.6, y: 3.2, w: 9.0, h: 0.5,
      fontSize: 16, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
  // cyan→purple band segment
  slide.addShape("rect", {
    x: 3.6, y: 4.0, w: 0.75, h: 0.05,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addShape("rect", {
    x: 4.35, y: 4.0, w: 0.75, h: 0.05,
    fill: { color: c.secondary }, line: { type: "none" },
  });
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
  drawBrandMark(slide, 11.4, 0.4, { size: 0.34, withText: true });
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
    let actualH = blockH;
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
      const cols = b.cols || Math.min((b.items || []).length, 4);
      const rows = Math.ceil((b.items || []).length / cols);
      const cardH = b.cardH || 1.6;
      actualH = rows * cardH + (rows - 1) * 0.18;
      cardGrid(slide, b.items || [], { y: cursorY, cardH, cols });
    } else if (b.type === "color_grid") {
      const cols = b.cols || Math.min((b.items || []).length, 5);
      const rows = Math.ceil((b.items || []).length / cols);
      const cardH = b.cardH || 1.4;
      actualH = rows * cardH + (rows - 1) * 0.15;
      colorSwatchGrid(slide, b.items || [], { y: cursorY, cardH, cols });
    } else if (b.type === "icon_grid") {
      iconGrid(slide, b.items || [], { y: cursorY, cardH: b.cardH || 1.7, cols: b.cols });
      const cols2 = b.cols || 4;
      const rows2 = Math.ceil((b.items || []).length / cols2);
      const cardH2 = b.cardH || 1.7;
      actualH = rows2 * cardH2 + (rows2 - 1) * 0.15;
    } else if (b.type === "step_flow") {
      stepFlow(slide, b.items || [], { y: cursorY });
    }
    cursorY += actualH + 0.2;
  });
  if (def.conclusion) {
    drawConclusionBar(slide, def.conclusion);
  }
}

/** 5. Two column */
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
    const schemeKey = col.scheme || (i === 0 ? "slate" : "cyan");
    const scheme = CARD_SCHEMES[schemeKey];
    slide.addShape("rect", {
      x, y, w: colW, h: colH,
      fill: { color: scheme.bg },
      line: { color: c.line, width: 0.5 },
    });
    slide.addShape("rect", {
      x, y, w: colW, h: 0.05,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    if (col.title) {
      slide.addText(col.title, {
        x: x + 0.25, y: y + 0.2, w: colW - 0.5, h: 0.5,
        fontSize: 18, fontFace: theme.fonts.heading, bold: true,
        color: scheme.title || scheme.bar, align: "left", valign: "middle",
      });
    }
    const innerY = y + 0.8;
    const innerH = colH - 0.9;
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
            color: c.text, align: "left", valign: "top",
            bullet: { code: "25B8" },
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

/** 6. Three column cards */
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
  if (!def.accents && def.rows) {
    const schemeKeys = ["cyan", "purple", "blue", "green", "red", "amber"];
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
    const [value, label, change, schemeKey = "cyan"] = Array.isArray(it) ? it : [it.value, it.label, it.change, it.scheme || "cyan"];
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.cyan;
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: scheme.bg },
      line: { color: scheme.bar, width: 0.75 },
    });
    slide.addShape("rect", {
      x, y, w: cardW, h: 0.05,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    slide.addText(value, {
      x: x + 0.2, y: y + 0.4, w: cardW - 0.4, h: cardH * 0.45,
      fontSize: cardH * 11, fontFace: theme.fonts.number, bold: true,
      color: scheme.bar, align: "left", valign: "middle",
    });
    slide.addText(label, {
      x: x + 0.2, y: y + cardH * 0.55, w: cardW - 0.4, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading,
      color: c.text, align: "left", valign: "top",
    });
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
  slide.addShape("line", {
    x: x0, y: yLine, w: totalW, h: 0,
    line: { color: c.line, width: 1.5 },
  });
  items.forEach((it, i) => {
    let time, label, desc, schemeKey;
    if (Array.isArray(it)) {
      [time, label, desc = "", schemeKey = "cyan"] = it;
    } else {
      time = it.time || "";
      label = it.label || it.title || "";
      desc = it.desc || it.description || "";
      schemeKey = it.scheme || "cyan";
    }
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.cyan;
    const cx = x0 + i * (cellW + gap) + cellW / 2;
    slide.addShape("rect", {
      x: cx - 0.18, y: yLine - 0.18, w: 0.36, h: 0.36,
      fill: { color: scheme.bar }, line: { type: "none" },
      rotate: 45,
    });
    slide.addText(time, {
      x: cx - cellW / 2, y: yLine - 0.95, w: cellW, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: scheme.bar, align: "center", valign: "middle",
    });
    slide.addText(label, {
      x: cx - cellW / 2, y: yLine + 0.3, w: cellW, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: c.text, align: "center", valign: "middle",
    });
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
    const [name, role, desc, schemeKey = "cyan"] = Array.isArray(m) ? m : [m.name, m.role, m.desc, m.scheme || "cyan"];
    const scheme = CARD_SCHEMES[schemeKey] || CARD_SCHEMES.cyan;
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: c.bgPanel },
      line: { color: scheme.bar, width: 0.75 },
    });
    const avatarD = 0.9;
    const ax = x + cardW / 2 - avatarD / 2;
    const ay = y + 0.3;
    slide.addShape("ellipse", {
      x: ax, y: ay, w: avatarD, h: avatarD,
      fill: { color: scheme.bg },
      line: { color: scheme.bar, width: 1.5 },
    });
    slide.addText((name || "?").charAt(0), {
      x: ax, y: ay, w: avatarD, h: avatarD,
      fontSize: avatarD * 32, fontFace: theme.fonts.heading, bold: true,
      color: scheme.bar, align: "center", valign: "middle",
    });
    slide.addText(name, {
      x: x + 0.1, y: ay + avatarD + 0.15, w: cardW - 0.2, h: 0.4,
      fontSize: 16, fontFace: theme.fonts.heading, bold: true,
      color: c.text, align: "center", valign: "middle",
    });
    if (role) {
      slide.addText(role, {
        x: x + 0.1, y: ay + avatarD + 0.55, w: cardW - 0.2, h: 0.35,
        fontSize: 12, fontFace: theme.fonts.body,
        color: scheme.bar, align: "center", valign: "middle",
      });
    }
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
  if (def.arrow !== false) {
    const d = 0.7;
    const cx = 0.5 + 6.0 + 0.15;   // gap center
    const cy = 1.25 + 4.6 / 2;     // content-area vertical center
    slide.addShape("rect", {
      x: cx - d / 2, y: cy - d / 2, w: d, h: d,
      fill: { color: c.primary },
      line: { color: c.bg, width: 2 },
      rotate: 45,
    });
    slide.addText(">", {
      x: cx - d / 2, y: cy - d / 2, w: d, h: d,
      fontSize: 18, fontFace: theme.fonts.heading, bold: true,
      color: c.bg, align: "center", valign: "middle",
    });
  }
}

/** 11.5 chart — native chart page */
const CHART_COLORS = ["22D3EE", "8B5CF6", "3B82F6", "34D399", "F59E0B", "F87171", "F472B6"];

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
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 12. quote — large quote on the left */
function renderQuote(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  slide.addShape("rect", {
    x: 0.5, y: 1.6, w: 0.4, h: 3.5,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addText("\u201C", {
    x: 1.2, y: 1.4, w: 1.5, h: 1.5,
    fontSize: 96, fontFace: theme.fonts.heading, bold: true,
    color: c.primary, align: "left", valign: "top",
  });
  slide.addText(def.quote || "", {
    x: 1.2, y: 2.3, w: 11.5, h: 2.4,
    fontSize: 22, fontFace: theme.fonts.heading,
    color: c.text, italic: true, align: "left", valign: "top",
  });
  if (def.author) {
    slide.addText(`— ${def.author}`, {
      x: 1.2, y: 4.9, w: 11.5, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
}

/** 12.5 image_text — title + one column text/bullets, one column image (cover/contain fit) */
function imageTextSlide(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const PW = 13.33;
  const PH = 7.5;
  const MX = theme.safe.xLeft;            // 0.5
  const TOP = 1.25;                       // content top as renderContent/renderTwoColumn use
  const BOT = theme.safe.contentYBottom;  // 6.1
  const GAP = 0.4;
  const imgObj = typeof def.image === "string" ? { src: def.image } : def.image || {};
  const caption = imgObj.caption || "";
  const hasText = !!(def.text || (def.bullets && def.bullets.length));
  const colW = hasText ? (PW - 2 * MX - GAP) / 2 : PW - 2 * MX;
  // reserve the caption row and conclusion-bar clearance so they never collide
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
      color: c.text, align: "left", valign: "top", lineSpacingMultiple: 1.25,
    });
  }
  if (def.bullets && def.bullets.length) {
    bulletList(slide, txtX, TOP + (def.text ? 1.9 : 0), colW, BOT - TOP - (def.text ? 1.9 : 0), def.bullets);
  }
  if (def.conclusion) {
    drawConclusionBar(slide, def.conclusion);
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
    slide.addShape("rect", {
      x: 0, y: 0, w: PW, h: PH,
      fill: { color: c.bgPanel }, line: { color: c.line, width: 0.5 },
    });
    slide.addText("image unavailable: " + path.basename(String(imgObj.src || "")), {
      x: PW / 2 - 2.5, y: PH / 2 - 0.2, w: 5, h: 0.4,
      fontSize: theme.sizes.caption, fontFace: theme.fonts.body, italic: true,
      color: c.textMuted, align: "center", valign: "middle",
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
        color: c.text, align: "left", valign: "top",
      });
    }
    if (caption) {
      slide.addText(caption, {
        x: MX, y: PH - 0.76, w: PW - 2 * MX, h: 0.3,
        fontSize: theme.sizes.body, fontFace: theme.fonts.body,
        color: c.textSub, align: "left", valign: "top",
      });
    }
    if (source) {
      slide.addText("Source: " + source, {
        x: MX, y: PH - 0.44, w: PW - 2 * MX, h: 0.26,
        fontSize: 9, fontFace: theme.fonts.body, italic: true,
        color: c.textMuted, align: "left", valign: "top",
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

// diagram/poster chrome tokens — dark variant: lanes = CARD_SCHEMES panel fills
// (cyan/blue/purple), nodes = bgPanel fill + neon accent borders, edges/labels =
// the visible-on-dark muted pair; poster = purple panel band + cyan title + purple divider
const DIAGRAM = {
  laneFills: ["0F2733", "122240", "1D1735"],
  node: { fill: "141E30", border: "22D3EE", text: "F8FAFC",
          storeFill: "0F2733", storeBorder: "22D3EE",
          externalBorder: "8CA0B8", externalText: "8CA0B8",
          decisionFill: "1D1735", decisionBorder: "8B5CF6" },
  edge: { color: "8CA0B8", label: "CBD5E1", width: 1.25 },
  poster: { band: "1D1735", bandText: "22D3EE", divider: "8B5CF6", footFill: "141E30", footText: "CBD5E1" },
};

// diagram/poster page background — must match meta.json color_scheme.background_light
// exactly (141E30, NOT the deck bg 0B1220): the html engine renders these two page
// types on the light background_light slide, and compare_decks.py gates the per-slide
// bg srgbClr exactly against it
const DIAGRAM_BG = "141E30";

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
  // light-class page bg for the parity gate (see DIAGRAM_BG comment) — NOT drawBg
  slide.background = { color: DIAGRAM_BG };
  drawContentHeader(slide, {
    title: def.title, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const g = normalizeDiagram(def);
  const MX = theme.safe.xLeft;
  const box = { x: MX, y: 1.25, w: 13.33 - 2 * MX, h: theme.safe.contentYBottom - 1.25 };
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
        fill: { color: c.bgPanelAlt }, line: { color: c.line, width: 0.75 } });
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
      fontFace: theme.fonts.body, fontSize: 12, color: c.text, lineSpacingMultiple: 1.3 });
  } else if (b.type === "callout") {
    const scheme = CARD_SCHEMES[b.scheme] || CARD_SCHEMES.cyan;
    slide.addShape("rect", { x: box.x, y: box.y, w: box.w, h: box.h,
      fill: { color: scheme.bg }, line: { type: "none" } });
    slide.addShape("rect", { x: box.x, y: box.y, w: 0.06, h: box.h, fill: { color: scheme.bar }, line: { type: "none" } });
    slide.addText(b.text || "", { x: box.x + 0.2, y: box.y, w: box.w - 0.4, h: box.h, margin: 0, valign: "middle", bold: true,
      fontFace: theme.fonts.body, fontSize: 13, color: scheme.bar });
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
  // light-class page bg for the parity gate (see DIAGRAM_BG comment) — no drawBg, no header, no page number
  slide.background = { color: DIAGRAM_BG };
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

/** 13. closing — closing page */
function renderClosing(pres, slide, def) {
  drawBg(slide);
  drawNeonBand(slide);
  slide.addText(def.text || "Thanks", {
    x: 3.17, y: 3.0, w: 7, h: 1.5,
    fontSize: theme.sizes.end, fontFace: theme.fonts.heading,
    color: c.text, align: "center", valign: "middle",
  });
  // cyan→purple band segment (horizontally centered)
  slide.addShape("rect", {
    x: 5.5, y: 4.7, w: 1.16, h: 0.05,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addShape("rect", {
    x: 6.66, y: 4.7, w: 1.16, h: 0.05,
    fill: { color: c.secondary }, line: { type: "none" },
  });
  if (def.tagline) {
    slide.addText(def.tagline, {
      x: 4.5, y: 5.0, w: 4.33, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: c.textSub, align: "center", valign: "middle",
    });
  }
  if (def.contact) {
    slide.addText(def.contact, {
      x: 4.5, y: 5.5, w: 4.33, h: 0.4,
      fontSize: 12, fontFace: theme.fonts.body,
      color: c.primary, align: "center", valign: "middle",
    });
  }
  drawBrandMark(slide, 0.6, 6.8, { size: 0.34, withText: true });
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
  pres.title = (content.meta && content.meta.title) || "NEXA Dark-Tech Presentation";
  pres.author = (content.meta && content.meta.author) || "NEXA";
  pres.company = "NEXA";

  // A type this template does not implement renders as a plain content page (same rule in
// every template and in the HTML engine) — it must never be dropped silently.
  const slides = (content.slides || []).map((s) => (RENDERERS[s.type] ? s : { ...s, type: "content" }));
  const total = slides.length;

  for (let i = 0; i < slides.length; i++) {
    const def = { ...slides[i], _pageNo: i + 1, _total: total };
    const slide = pres.addSlide();
    RENDERERS[def.type](pres, slide, def, content);
  }

  const output = options.output || "dark-tech-output.pptx";
  await pres.writeFile({ fileName: output });
  return output;
}

module.exports = {
  createPresentation,
  theme,
  layouts: Object.keys(RENDERERS),
};
