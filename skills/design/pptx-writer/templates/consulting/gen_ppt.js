/**
 * Consulting consulting-report-style template — PptxGenJS implementation
 *
 * Visual signature:
 *   - white background + navy primary (1F3864) + single accent blue (2E74B5)
 *   - thick left navigation bar (0.18in navy) running throughout
 *   - square-corner cards (rectRadius 0) + thin top rule line, McKinsey-style restraint
 *   - best for: consulting reports, strategy analysis, due diligence, research presentations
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
    primary: "1F3864",       // navy (nav bar/table headers/titles)
    primaryDeep: "152747",   // deep navy (cover background)
    accent: "2E74B5",        // accent blue (the sole emphasis for data/links/graphics)
    accentLight: "DEEBF7",   // light blue fill (highlight bars/selected states)
    green: "548235",         // steady green (positive)
    red: "B02418",           // steady red (negative)
    text: "1A1A1A",          // body text near-black
    textSub: "444444",       // secondary text
    textMuted: "767676",     // muted text/footnotes
    line: "C9CDD4",          // divider
    lineLight: "E3E6EB",     // light divider
    bg: "FFFFFF",
    bgPanel: "F4F6F9",       // light gray-blue panel
    bgZebra: "F7F9FB",       // table zebra
  },
  fonts: {
    heading: "Microsoft YaHei",
    body: "Microsoft YaHei",
    number: "Microsoft YaHei",
    latin: "Inter",
  },
  sizes: {
    h1: 40,
    h2: 28,
    title: 22,
    cardTitle: 16,
    body: 14,
    caption: 11,
    sectionNum: 96,
    end: 66,
  },
  safe: {
    xLeft: 0.72,
    xRight: 12.7,
    contentYTop: 1.35,
    contentYBottom: 6.4,
    conclusionY: 6.45,
    footerY: 7.05,
  },
};

/* ============================================================
 * PANEL_SCHEMES — restrained three-color panels (navy/accent blue/neutral gray-blue)
 * ============================================================ */
const PANEL_SCHEMES = {
  navy:   { bg: "EDF1F7", bar: "1F3864" },
  blue:   { bg: "DEEBF7", bar: "2E74B5" },
  green:  { bg: "EAF1E5", bar: "548235" },
  red:    { bg: "F9ECEA", bar: "B02418" },
  gray:   { bg: "F4F6F9", bar: "5B6470" },
};

const c = theme.colors;

/* ============================================================
 * Basic drawing
 * ============================================================ */

/** White background + thick left nav bar (visual motif) */
function drawBg(slide) {
  slide.background = { color: c.bg };
  slide.addShape("rect", {
    x: 0, y: 0, w: 0.18, h: 7.5,
    fill: { color: c.primary }, line: { type: "none" },
  });
}

/** Section divider: light gray-blue background + left nav bar + large navy number */
function drawGridBg(slide) {
  slide.background = { color: c.bgPanel };
  slide.addShape("rect", {
    x: 0, y: 0, w: 0.18, h: 7.5,
    fill: { color: c.primary }, line: { type: "none" },
  });
}

/** Content-page header: action title (conclusion-style title) + thin top rule line + page number */
function drawContentHeader(slide, { title, kicker, pageNo, total, source }) {
  // kicker (small column label, optional)
  if (kicker) {
    slide.addText(kicker.toUpperCase(), {
      x: 0.55, y: 0.28, w: 9.5, h: 0.3,
      fontSize: 10, fontFace: theme.fonts.heading, bold: true,
      color: c.accent, align: "left", valign: "middle",
    });
  }
  // action title (navy bold)
  slide.addText(title || "", {
    x: 0.55, y: kicker ? 0.56 : 0.32, w: 10.2, h: 0.62,
    fontSize: theme.sizes.title, fontFace: theme.fonts.heading,
    color: c.primary, bold: true, align: "left", valign: "middle",
  });
  // top rule lines (below the title: 1pt navy heavy rule + extended thin line, consulting-report double rule)
  slide.addShape("line", {
    x: 0.55, y: kicker ? 1.28 : 1.05, w: 12.23, h: 0,
    line: { color: c.primary, width: 1 },
  });
  slide.addShape("line", {
    x: 0.55, y: kicker ? 1.32 : 1.09, w: 12.23, h: 0,
    line: { color: c.lineLight, width: 0.5 },
  });
  // brand wordmark top-right
  drawBrandMark(slide, 11.35, 0.35, { withText: true });
  // page number bottom-right
  if (pageNo != null) {
    const pageText = total
      ? `${String(pageNo).padStart(2, "0")} / ${String(total).padStart(2, "0")}`
      : `${pageNo}`;
    slide.addText(pageText, {
      x: 11.4, y: 7.08, w: 1.3, h: 0.3,
      fontSize: theme.sizes.caption, fontFace: theme.fonts.body,
      color: c.textMuted, align: "right",
    });
  }
  if (source) {
    slide.addText(`Source: ${source}`, {
      x: 0.55, y: 7.08, w: 8.0, h: 0.3,
      fontSize: 9, fontFace: theme.fonts.body,
      color: c.textMuted, italic: true, align: "left",
    });
  }
}

/** Brand wordmark: MERIDIAN (consulting-style serif-feel wordmark, demo placeholder) */
function drawBrandMark(slide, x, y, opts = {}) {
  const withText = opts.withText !== false;
  if (withText) {
    slide.addText("MERIDIAN", {
      x, y, w: 1.9, h: 0.34,
      fontSize: 13, fontFace: theme.fonts.heading,
      color: c.primary, bold: true, align: "right", valign: "middle",
      charSpacing: 2,
    });
  }
}

/** Conclusion bar (consulting-style takeaway box): light blue fill + navy left bar */
function drawConclusionBar(slide, text, opts = {}) {
  const y = opts.y || theme.safe.conclusionY;
  const barColor = opts.bar || c.primary;
  const bgColor = opts.bg || c.accentLight;
  slide.addShape("rect", {
    x: 0.55, y, w: 12.23, h: 0.55,
    fill: { color: bgColor },
    line: { type: "none" },
  });
  slide.addShape("rect", {
    x: 0.55, y, w: 0.07, h: 0.55,
    fill: { color: barColor }, line: { type: "none" },
  });
  slide.addText(text, {
    x: 0.78, y, w: 11.9, h: 0.55,
    fontSize: theme.sizes.body, fontFace: theme.fonts.heading,
    color: c.text, bold: true, align: "left", valign: "middle",
  });
}

/** Number block: navy square + white text (square corners) */
function drawNumberBlock(slide, x, y, num, opts = {}) {
  const d = opts.d || 0.5;
  slide.addShape("rect", {
    x, y, w: d, h: d,
    fill: { color: opts.color || c.primary }, line: { type: "none" },
  });
  slide.addText(String(num), {
    x, y, w: d, h: d,
    fontSize: d * 30, fontFace: theme.fonts.heading,
    color: c.bg, bold: true, align: "center", valign: "middle",
  });
}

/** Icon container: square light fill + navy/accent blue character */
function drawIconSquare(slide, cx, cy, d, schemeKey = "navy", iconChar = "") {
  const scheme = PANEL_SCHEMES[schemeKey] || PANEL_SCHEMES.navy;
  const x = cx - d / 2;
  const y = cy - d / 2;
  slide.addShape("rect", {
    x, y, w: d, h: d,
    fill: { color: scheme.bg },
    line: { color: scheme.bar, width: 0.75 },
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

/** card_grid — square-corner panel cards */
function cardGrid(slide, items, opts = {}) {
  const cols = opts.cols || Math.min(items.length, 3);
  const marginX = 0.55;
  const totalW = 12.23;
  const gap = 0.18;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = opts.cardH || 1.6;
  const y0 = opts.y || 1.5;
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = marginX + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const [title, desc, schemeKey = "navy"] = it;
    const scheme = PANEL_SCHEMES[schemeKey] || PANEL_SCHEMES.navy;
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: scheme.bg },
      line: { color: c.lineLight, width: 0.5 },
    });
    slide.addShape("rect", {
      x, y, w: 0.05, h: cardH,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    slide.addText(title, {
      x: x + 0.22, y: y + 0.16, w: cardW - 0.4, h: 0.45,
      fontSize: theme.sizes.cardTitle, fontFace: theme.fonts.heading,
      color: c.primary, bold: true, align: "left", valign: "top",
    });
    slide.addText(desc, {
      x: x + 0.22, y: y + 0.66, w: cardW - 0.44, h: cardH - 0.76,
      fontSize: 12, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
  });
}

/** kpi_row */
function kpiRow(slide, items, opts = {}) {
  const y = opts.y || 6.45;
  const x0 = 0.55;
  const totalW = 12.23;
  const gap = 0.12;
  const cellW = (totalW - gap * (items.length - 1)) / items.length;
  items.forEach((it, i) => {
    const [val, label, schemeKey = "blue"] = it;
    const scheme = PANEL_SCHEMES[schemeKey] || PANEL_SCHEMES.blue;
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

/** colorSwatchGrid */
function colorSwatchGrid(slide, items, opts = {}) {
  const cols = opts.cols || Math.min(items.length, 5);
  const marginX = 0.55;
  const totalW = 12.23;
  const gap = 0.15;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = opts.cardH || 1.4;
  const y0 = opts.y || 1.5;
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = marginX + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const mainFill = (it.bg || it.color || "FFFFFF").replace("#", "");
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: mainFill },
      line: { color: c.line, width: 0.5 },
    });
    if (it.bg && it.color) {
      slide.addShape("rect", {
        x, y: y + cardH - 0.18, w: cardW, h: 0.18,
        fill: { color: it.color.replace("#", "") }, line: { type: "none" },
      });
    }
    const lum =
      0.299 * parseInt(mainFill.slice(0, 2), 16) +
      0.587 * parseInt(mainFill.slice(2, 4), 16) +
      0.114 * parseInt(mainFill.slice(4, 6), 16);
    const textColor = lum > 150 ? c.text : "FFFFFF";
    const subColor = lum > 150 ? c.textSub : "E3E6EB";
    const hasBar = !!(it.bg && it.color);
    slide.addText(
      [
        { text: it.label || "", options: { fontSize: 11, bold: true, color: textColor, breakLine: true } },
        { text: (it.rgb || "") + "\n", options: { fontSize: 8.5, color: subColor } },
        { text: it.hex || "", options: { fontSize: 11, bold: true, color: textColor } },
      ],
      {
        x: x + 0.15, y: y + (hasBar ? 0.12 : 0.12), w: cardW - 0.3, h: cardH - (hasBar ? 0.36 : 0.2),
        align: "left", valign: "top", fontFace: theme.fonts.body,
      }
    );
  });
}

/** icon_grid */
function iconGrid(slide, items, opts = {}) {
  const cols = opts.cols || 4;
  const totalW = 12.23;
  const marginX = 0.55;
  const gap = 0.18;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = opts.cardH || 1.7;
  const y0 = opts.y || 1.5;
  const defaultSchemes = ["navy", "blue", "gray", "green"];
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = marginX + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const schemeKey = it.scheme || defaultSchemes[i % defaultSchemes.length];
    const scheme = PANEL_SCHEMES[schemeKey] || PANEL_SCHEMES.navy;
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: c.bg },
      line: { color: c.line, width: 0.5 },
    });
    drawIconSquare(slide, x + 0.55, y + cardH / 2, 0.68, schemeKey, it.icon || "");
    slide.addText(it.label || "", {
      x: x + 1.0, y: y + 0.22, w: cardW - 1.15, h: 0.4,
      fontSize: theme.sizes.cardTitle, fontFace: theme.fonts.heading,
      color: c.primary, bold: true, align: "left", valign: "top",
    });
    slide.addText(it.desc || "", {
      x: x + 1.0, y: y + 0.62, w: cardW - 1.15, h: cardH - 0.75,
      fontSize: 10.5, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
  });
}

/** styled_table — navy header + zebra + heavy top/bottom rules (consulting three-line table variant) */
function styledTable(slide, def, opts = {}) {
  const y0 = opts.y || 1.5;
  const x0 = opts.x0 || 0.55;
  const totalW = opts.totalW || 12.23;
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
  const accents = def.accents || rows.map(() => c.accent);
  const rowH = def.row_h || 0.52;
  const headerH = 0.44;
  // header row
  slide.addShape("rect", {
    x: x0, y: y0, w: totalW, h: headerH,
    fill: { color: c.primary }, line: { type: "none" },
  });
  headers.forEach((h, i) => {
    slide.addText(String(h), {
      x: colX[i] + 0.14, y: y0, w: colW[i] - 0.28, h: headerH,
      fontSize: 12, fontFace: theme.fonts.heading, bold: true,
      color: c.bg, align: aligns[i] || "L", valign: "middle",
    });
  });
  rows.forEach((row, ri) => {
    const ry = y0 + headerH + ri * rowH;
    if (ri % 2 === 1) {
      slide.addShape("rect", {
        x: x0, y: ry, w: totalW, h: rowH,
        fill: { color: c.bgZebra }, line: { type: "none" },
      });
    }
    // first-column accent marker (short blue bar on the left)
    slide.addShape("rect", {
      x: x0, y: ry + rowH * 0.25, w: 0.05, h: rowH * 0.5,
      fill: { color: accents[ri] || c.accent }, line: { type: "none" },
    });
    row.forEach((cell, ci) => {
      const cellSpec = typeof cell === "object" && cell !== null ? cell : { text: cell };
      const text = cellSpec.text || "";
      const textOpts = cellSpec.options || {};
      slide.addText(String(text), {
        x: colX[ci] + 0.14, y: ry, w: colW[ci] - 0.28, h: rowH,
        fontSize: textOpts.size || 11,
        fontFace: textOpts.font || theme.fonts.body,
        color: textOpts.color || c.text,
        bold: !!textOpts.bold,
        align: aligns[ci] || "L", valign: "middle",
      });
    });
  });
  // bottom heavy rule (consulting-style table finish)
  slide.addShape("line", {
    x: x0, y: y0 + headerH + rows.length * rowH, w: totalW, h: 0,
    line: { color: c.primary, width: 1 },
  });
}

/** step_flow */
function stepFlow(slide, items, opts = {}) {
  const y = opts.y || 2.6;
  const x0 = 0.55;
  const totalW = 12.23;
  const n = items.length;
  const gap = 0.14;
  const cellW = (totalW - gap * (n - 1)) / n;
  items.forEach((it, i) => {
    let label, desc, schemeKey;
    if (it.length === 3) {
      [label, desc, schemeKey = "navy"] = it;
    } else {
      label = String(i + 1).padStart(2, "0");
      desc = it[0];
      schemeKey = it[1] || "navy";
    }
    const scheme = PANEL_SCHEMES[schemeKey] || PANEL_SCHEMES.navy;
    const x = x0 + i * (cellW + gap);
    slide.addShape("rect", {
      x, y, w: cellW, h: 1.1,
      fill: { color: scheme.bg },
      line: { color: c.lineLight, width: 0.5 },
    });
    drawNumberBlock(slide, x + 0.16, y + 0.16, i + 1, { d: 0.38, color: scheme.bar });
    slide.addText(label, {
      x: x + 0.64, y: y + 0.14, w: cellW - 0.74, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: scheme.bar, align: "left", valign: "middle",
    });
    slide.addText(desc, {
      x: x + 0.14, y: y + 0.6, w: cellW - 0.28, h: 0.45,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "top",
    });
    if (i < n - 1) {
      slide.addText(">", {
        x: x + cellW + 0.02, y, w: gap + 0.06, h: 1.1,
        fontSize: 16, fontFace: theme.fonts.heading, bold: true,
        color: c.textMuted, align: "center", valign: "middle",
      });
    }
  });
}

/** bullet list — consulting-style short-dash bullet */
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
    bullet: { code: "2013" },
  });
}

/* ============================================================
 * Content image loading (image_text / full_image)
 * ============================================================ */

let CONTENT_DIR = null; // set by createPresentation; base for content-relative image paths

const IMAGE_MIME = { png: "png", jpg: "jpeg", jpeg: "jpeg", gif: "gif", webp: "webp", bmp: "bmp" };

/** meta.json color_scheme.background_dark (1F3864) — full_image letterbox/scrim base */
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

/** Muted placeholder box (square corners, consulting motif) */
function imagePlaceholder(pres, slide, box, src) {
  slide.addShape("rect", {
    x: box.x, y: box.y, w: box.w, h: box.h,
    fill: { color: c.bgPanel }, line: { color: c.lineLight, width: 0.75 },
  });
  slide.addText("image unavailable: " + path.basename(String(src || "")), {
    x: box.x, y: box.y + box.h / 2 - 0.2, w: box.w, h: 0.4, margin: 0, align: "center",
    fontFace: theme.fonts.body, fontSize: theme.sizes.caption, italic: true, color: c.textMuted,
  });
}

/* ============================================================
 * 14 layout functions
 * ============================================================ */

/** 1. Cover — deep navy full background + left info column */
function renderCover(pres, slide, def) {
  slide.background = { color: c.primaryDeep };
  // solid navy info strip on the left (forms a 1/3 split against the whitespace on the right)
  slide.addShape("rect", {
    x: 0, y: 0, w: 0.5, h: 7.5,
    fill: { color: c.primary }, line: { type: "none" },
  });
  // report-type label (kicker)
  if (def.kicker) {
    slide.addText(def.kicker.toUpperCase(), {
      x: 1.0, y: 1.7, w: 8.0, h: 0.35,
      fontSize: 13, fontFace: theme.fonts.heading, bold: true,
      color: c.accentLight, align: "left", valign: "middle",
      charSpacing: 2,
    });
  }
  // main title
  slide.addText(def.title || "", {
    x: 1.0, y: 2.15, w: 10.5, h: 1.6,
    fontSize: theme.sizes.h1, fontFace: theme.fonts.heading,
    color: "FFFFFF", bold: true, align: "left", valign: "top",
  });
  // subtitle
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 1.0, y: 3.85, w: 10.5, h: 0.55,
      fontSize: 18, fontFace: theme.fonts.heading,
      color: "C9D4E8", align: "left", valign: "middle",
    });
  }
  // date/version
  if (def.date_version || def.date) {
    slide.addText(def.date_version || def.date, {
      x: 1.0, y: 4.45, w: 10.5, h: 0.4,
      fontSize: 13, fontFace: theme.fonts.body,
      color: "8FA3C4", align: "left", valign: "middle",
    });
  }
  // bottom thin rule line + confidentiality note slot
  slide.addShape("line", {
    x: 1.0, y: 6.6, w: 4.0, h: 0,
    line: { color: c.accent, width: 2 },
  });
  if (def.tagline) {
    slide.addText(def.tagline, {
      x: 1.0, y: 6.75, w: 10.5, h: 0.35,
      fontSize: 11, fontFace: theme.fonts.body, italic: true,
      color: "8FA3C4", align: "left", valign: "middle",
    });
  }
  drawBrandMarkDark(slide, 10.6, 0.5);
}

/** Wordmark on the dark background (white) */
function drawBrandMarkDark(slide, x, y) {
  slide.addText("MERIDIAN", {
    x, y, w: 2.1, h: 0.4,
    fontSize: 14, fontFace: theme.fonts.heading,
    color: "FFFFFF", bold: true, align: "right", valign: "middle",
    charSpacing: 2,
  });
}

/** 2. Agenda — consulting-style two-segment numbered list */
function renderAgenda(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title || "Contents",
    pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const items = def.items || [];
  const y0 = 1.6;
  const rowH = 0.68;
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
    // number (accent blue thin type, no color block)
    slide.addText(num, {
      x: 0.7, y, w: 0.7, h: rowH,
      fontSize: 20, fontFace: theme.fonts.number,
      color: c.accent, bold: true, align: "left", valign: "middle",
    });
    slide.addText(name, {
      x: 1.55, y, w: 5.2, h: rowH,
      fontSize: 16, fontFace: theme.fonts.heading, bold: true,
      color: c.primary, align: "left", valign: "middle",
    });
    slide.addText(desc, {
      x: 6.9, y, w: 4.1, h: rowH,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
    if (pageRange) {
      slide.addText(pageRange, {
        x: 11.1, y, w: 1.6, h: rowH,
        fontSize: 11, fontFace: theme.fonts.heading, bold: true,
        color: c.accent, align: "right", valign: "middle",
      });
    }
    // thin line between rows
    slide.addShape("line", {
      x: 0.7, y: y + rowH, w: 12.0, h: 0,
      line: { color: c.lineLight, width: 0.5 },
    });
  });
}

/** 3. Section divider */
function renderSection(pres, slide, def) {
  drawGridBg(slide);
  slide.addText(def.num || "01", {
    x: 0.7, y: 1.7, w: 3.2, h: 2.2,
    fontSize: theme.sizes.sectionNum, fontFace: theme.fonts.number,
    color: c.primary, bold: true, align: "left", valign: "top",
  });
  // heavy accent blue line under the number
  slide.addShape("line", {
    x: 0.75, y: 4.0, w: 1.6, h: 0,
    line: { color: c.accent, width: 3 },
  });
  slide.addText(def.title || "", {
    x: 4.2, y: 2.5, w: 8.4, h: 0.8,
    fontSize: 32, fontFace: theme.fonts.heading, bold: true,
    color: c.primary, align: "left", valign: "middle",
  });
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 4.2, y: 3.35, w: 8.4, h: 0.5,
      fontSize: 15, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
  if (def.page_no != null) {
    const pageText = def.total
      ? `${String(def.page_no).padStart(2, "0")} / ${String(def.total).padStart(2, "0")}`
      : `${def.page_no}`;
    slide.addText(pageText, {
      x: 11.1, y: 7.08, w: 1.6, h: 0.3,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textMuted, align: "right",
    });
  }
}

/** 4. Generic content page */
function renderContent(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, kicker: def.kicker, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const blocks = def.blocks || [];
  let cursorY = def.kicker ? 1.55 : 1.35;
  blocks.forEach((b) => {
    const blockH = b.h || 1.5;
    if (b.type === "bullets") {
      bulletList(slide, 0.7, cursorY, 11.9, blockH, b.items || []);
    } else if (b.type === "paragraph") {
      slide.addText(b.text || "", {
        x: 0.7, y: cursorY, w: 11.9, h: blockH,
        fontSize: theme.sizes.body, fontFace: theme.fonts.body,
        color: c.text, align: "left", valign: "top",
      });
    } else if (b.type === "kpi") {
      kpiRow(slide, b.items || [], { y: cursorY });
    } else if (b.type === "callout") {
      drawConclusionBar(slide, b.text || "", {
        y: cursorY,
        bar: b.scheme === "green" ? c.green : b.scheme === "red" ? c.red : c.primary,
        bg: b.scheme === "green" ? "EAF1E5" : b.scheme === "red" ? "F9ECEA" : c.accentLight,
      });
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

/** 5. Two column */
function renderTwoColumn(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, kicker: def.kicker, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const left = def.left || {};
  const right = def.right || {};
  const colW = 5.95;
  const colH = 4.4;
  const y = 1.5;
  [left, right].forEach((col, i) => {
    const x = 0.55 + i * (colW + 0.33);
    const schemeKey = col.scheme || (i === 0 ? "gray" : "navy");
    const scheme = PANEL_SCHEMES[schemeKey];
    slide.addShape("rect", {
      x, y, w: colW, h: colH,
      fill: { color: scheme.bg },
      line: { color: c.lineLight, width: 0.5 },
    });
    slide.addShape("rect", {
      x, y, w: 0.05, h: colH,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    if (col.title) {
      slide.addText(col.title, {
        x: x + 0.25, y: y + 0.2, w: colW - 0.5, h: 0.5,
        fontSize: 17, fontFace: theme.fonts.heading, bold: true,
        color: scheme.bar, align: "left", valign: "middle",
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
            bullet: { code: "2013" },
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
    title: def.title, kicker: def.kicker, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  cardGrid(slide, def.items || [], { y: 1.5, cardH: def.cardH || 3.9, cols: Math.min((def.items || []).length, 3) });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 7. data */
function renderData(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, kicker: def.kicker, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  if (!def.accents && def.rows) {
    const keys = ["navy", "blue", "gray", "green"];
    def.accents = def.rows.map((_, i) => PANEL_SCHEMES[keys[i % keys.length]].bar);
  }
  styledTable(slide, def, { y: 1.5, x0: 0.55, totalW: 12.23 });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 8. kpi */
function renderKpi(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, kicker: def.kicker, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const items = def.items || [];
  if (items.length === 0) return;
  const cols = Math.min(items.length, 4);
  const rows = Math.ceil(items.length / cols);
  const totalW = 12.23;
  const gap = 0.18;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = def.cardH || (rows === 1 ? 4.2 : 2.0);
  const y0 = 1.5;
  items.forEach((it, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = 0.55 + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const [value, label, change, schemeKey = "blue"] = Array.isArray(it) ? it : [it.value, it.label, it.change, it.scheme || "blue"];
    const scheme = PANEL_SCHEMES[schemeKey] || PANEL_SCHEMES.blue;
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: scheme.bg },
      line: { color: c.lineLight, width: 0.5 },
    });
    // top line (no top bar — a thin rule line)
    slide.addShape("line", {
      x, y, w: cardW, h: 0,
      line: { color: scheme.bar, width: 1.5 },
    });
    slide.addText(value, {
      x: x + 0.22, y: y + 0.45, w: cardW - 0.44, h: cardH * 0.42,
      fontSize: cardH * 10, fontFace: theme.fonts.number, bold: true,
      color: scheme.bar, align: "left", valign: "middle",
    });
    slide.addText(label, {
      x: x + 0.22, y: y + cardH * 0.58, w: cardW - 0.44, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading,
      color: c.primary, align: "left", valign: "top",
    });
    if (change) {
      slide.addText(change, {
        x: x + 0.22, y: y + cardH - 0.48, w: cardW - 0.44, h: 0.35,
        fontSize: 11, fontFace: theme.fonts.body, italic: true,
        color: c.textSub, align: "left", valign: "top",
      });
    }
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 9. timeline */
function renderTimeline(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, kicker: def.kicker, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const items = def.items || [];
  if (items.length === 0) return;
  const yLine = 3.1;
  const x0 = 0.55;
  const totalW = 12.23;
  const gap = 0.18;
  const cellW = (totalW - gap * (items.length - 1)) / items.length;
  slide.addShape("line", {
    x: x0, y: yLine, w: totalW, h: 0,
    line: { color: c.line, width: 1 },
  });
  items.forEach((it, i) => {
    let time, label, desc, schemeKey;
    if (Array.isArray(it)) {
      [time, label, desc = "", schemeKey = "navy"] = it;
    } else {
      time = it.time || "";
      label = it.label || it.title || "";
      desc = it.desc || it.description || "";
      schemeKey = it.scheme || "navy";
    }
    const scheme = PANEL_SCHEMES[schemeKey] || PANEL_SCHEMES.navy;
    const cx = x0 + i * (cellW + gap) + cellW / 2;
    // square node (square corners)
    slide.addShape("rect", {
      x: cx - 0.15, y: yLine - 0.15, w: 0.3, h: 0.3,
      fill: { color: c.bg },
      line: { color: scheme.bar, width: 1.5 },
    });
    slide.addShape("rect", {
      x: cx - 0.06, y: yLine - 0.06, w: 0.12, h: 0.12,
      fill: { color: scheme.bar }, line: { type: "none" },
    });
    slide.addText(time, {
      x: cx - cellW / 2, y: yLine - 0.95, w: cellW, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: scheme.bar, align: "center", valign: "middle",
    });
    slide.addText(label, {
      x: cx - cellW / 2, y: yLine + 0.3, w: cellW, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true,
      color: c.primary, align: "center", valign: "middle",
    });
    slide.addText(desc, {
      x: cx - cellW / 2, y: yLine + 0.75, w: cellW, h: 1.0,
      fontSize: 11, fontFace: theme.fonts.body,
      color: c.textSub, align: "center", valign: "top",
    });
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 10. team */
function renderTeam(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, kicker: def.kicker, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const members = def.members || [];
  if (members.length === 0) return;
  const cols = Math.min(members.length, 4);
  const rows = Math.ceil(members.length / cols);
  const totalW = 12.23;
  const gap = 0.18;
  const cardW = (totalW - gap * (cols - 1)) / cols;
  const cardH = def.cardH || (rows === 1 ? 4.1 : 2.0);
  const y0 = 1.5;
  members.forEach((m, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = 0.55 + col * (cardW + gap);
    const y = y0 + row * (cardH + gap);
    const [name, role, desc, schemeKey = "navy"] = Array.isArray(m) ? m : [m.name, m.role, m.desc, m.scheme || "navy"];
    const scheme = PANEL_SCHEMES[schemeKey] || PANEL_SCHEMES.navy;
    slide.addShape("rect", {
      x, y, w: cardW, h: cardH,
      fill: { color: c.bg },
      line: { color: c.line, width: 0.5 },
    });
    const avatarD = 0.85;
    const ax = x + cardW / 2 - avatarD / 2;
    const ay = y + 0.28;
    slide.addShape("ellipse", {
      x: ax, y: ay, w: avatarD, h: avatarD,
      fill: { color: scheme.bg },
      line: { color: scheme.bar, width: 1.25 },
    });
    slide.addText((name || "?").charAt(0), {
      x: ax, y: ay, w: avatarD, h: avatarD,
      fontSize: avatarD * 30, fontFace: theme.fonts.heading, bold: true,
      color: scheme.bar, align: "center", valign: "middle",
    });
    slide.addText(name, {
      x: x + 0.1, y: ay + avatarD + 0.12, w: cardW - 0.2, h: 0.4,
      fontSize: 15, fontFace: theme.fonts.heading, bold: true,
      color: c.primary, align: "center", valign: "middle",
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
    const d = 0.6;
    const cx = 0.55 + 5.95 + 0.33 / 2;  // gap center
    const cy = 1.5 + 4.4 / 2;           // content-area vertical center
    slide.addShape("ellipse", {
      x: cx - d / 2, y: cy - d / 2, w: d, h: d,
      fill: { color: c.accent },
      line: { color: c.bg, width: 2 },
    });
    slide.addText("vs", {
      x: cx - d / 2, y: cy - d / 2, w: d, h: d,
      fontSize: 14, fontFace: theme.fonts.heading, bold: true, italic: true,
      color: c.bg, align: "center", valign: "middle",
    });
  }
}

/** 11.5 chart */
const CHART_COLORS = ["1F3864", "2E74B5", "5B87B5", "8FA3C4", "548235", "B02418", "A68B5B"];

function renderChart(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, kicker: def.kicker, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const charts = (def.charts && def.charts.length) ? def.charts : [def];
  const gap = 0.4;
  const totalW = 12.23;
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
      x: 0.55 + i * (cw + gap),
      y: 1.6,
      w: cw,
      h: ch.h || 4.4,
      chartColors: ch.colors || CHART_COLORS,
      showLegend: isPie || data.length > 1,
      legendPos: "b",
      legendFontSize: 10,
      legendFontFace: theme.fonts.body,
      legendColor: c.textSub,
      showTitle: !!ch.chartTitle,
      title: ch.chartTitle || "",
      titleColor: c.primary,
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
      opts.valGridLine = { color: c.lineLight, style: "solid", size: 0.5 };
      opts.catGridLine = { style: "none" };
    }
    if (type === "line") {
      opts.lineSize = 2.25;
      opts.lineSmooth = false;   // consulting-style lines are not smoothed (data rigor)
      opts.lineDataSymbol = "circle";
      opts.lineDataSymbolSize = 6;
      if (ch.showValue) opts.showValue = true;
    }
    if (type === "bar") {
      opts.barGapWidthPct = ch.barGapWidthPct || 80;
      if (ch.barDir) opts.barDir = ch.barDir;
      if (ch.showValue) opts.showValue = true;
    }
    if (isPie) {
      opts.showPercent = true;
      opts.dataLabelPosition = "outEnd";
      if (type === "doughnut") opts.holeSize = ch.holeSize || 50;
      if (ch.legend === false) opts.showLegend = false;
    }
    slide.addChart(type, data, opts);
  });
  if (def.conclusion) drawConclusionBar(slide, def.conclusion);
}

/** 12. quote */
function renderQuote(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, kicker: def.kicker, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  slide.addShape("rect", {
    x: 0.7, y: 1.8, w: 0.35, h: 3.2,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addText("\u201C", {
    x: 1.35, y: 1.6, w: 1.5, h: 1.5,
    fontSize: 88, fontFace: theme.fonts.heading, bold: true,
    color: c.accent, align: "left", valign: "top",
  });
  slide.addText(def.quote || "", {
    x: 1.35, y: 2.5, w: 11.2, h: 2.3,
    fontSize: 21, fontFace: theme.fonts.heading,
    color: c.text, italic: true, align: "left", valign: "top",
  });
  if (def.author) {
    slide.addText(`— ${def.author}`, {
      x: 1.35, y: 5.0, w: 11.2, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: c.textSub, align: "left", valign: "middle",
    });
  }
}

/** 13. closing */
function renderClosing(pres, slide, def) {
  slide.background = { color: c.primaryDeep };
  slide.addShape("rect", {
    x: 0, y: 0, w: 0.5, h: 7.5,
    fill: { color: c.primary }, line: { type: "none" },
  });
  slide.addText(def.text || "Thank You", {
    x: 3.17, y: 3.0, w: 7, h: 1.4,
    fontSize: theme.sizes.end, fontFace: theme.fonts.heading,
    color: "FFFFFF", align: "center", valign: "middle",
  });
  slide.addShape("line", {
    x: 5.9, y: 4.6, w: 1.53, h: 0,
    line: { color: c.accent, width: 3 },
  });
  if (def.tagline) {
    slide.addText(def.tagline, {
      x: 4.5, y: 4.9, w: 4.33, h: 0.4,
      fontSize: 14, fontFace: theme.fonts.body,
      color: "C9D4E8", align: "center", valign: "middle",
    });
  }
  if (def.contact) {
    slide.addText(def.contact, {
      x: 4.5, y: 5.4, w: 4.33, h: 0.4,
      fontSize: 12, fontFace: theme.fonts.body,
      color: "8FA3C4", align: "center", valign: "middle",
    });
  }
  drawBrandMarkDark(slide, 10.6, 6.8);
}

/* ============================================================
 * Image slide builders (image_text / full_image)
 * ============================================================ */

/** 14. image_text — content page: one image column + one text column */
function imageTextSlide(pres, slide, def) {
  drawBg(slide);
  drawContentHeader(slide, {
    title: def.title, kicker: def.kicker, pageNo: def._pageNo, total: def._total, source: def.source,
  });
  const PW = 13.33;
  const MX = theme.safe.xLeft;
  const TOP = def.kicker ? theme.safe.contentYTop + 0.2 : theme.safe.contentYTop;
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
      x: 0, y: 0, w: PW, h: PH, fill: { color: c.primaryDeep }, line: { type: "none" },
    });
    slide.addText("image unavailable: " + path.basename(String(imgObj.src || "")), {
      x: PW / 2 - 2.5, y: PH / 2 - 0.2, w: 5, h: 0.4, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: theme.sizes.caption, italic: true, color: "8FA3C4",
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
        fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: "C9D4E8",
      });
    }
    if (source) {
      slide.addText("Source: " + source, {
        x: MX, y: PH - 0.44, w: PW - 2 * MX, h: 0.26, margin: 0, italic: true,
        fontFace: theme.fonts.body, fontSize: 9, color: "8FA3C4",
      });
    }
  }
  const notes = [title, caption].filter(Boolean).join("\n");
  if (notes) slide.addNotes(notes);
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
  pres.layout = "LAYOUT_WIDE";
  pres.title = (content.meta && content.meta.title) || "Meridian Consulting Report";
  pres.author = (content.meta && content.meta.author) || "Meridian";
  pres.company = "Meridian Advisory";

  const slides = (content.slides || []).filter((s) => RENDERERS[s.type]);
  const total = slides.length;

  for (let i = 0; i < slides.length; i++) {
    const def = { ...slides[i], _pageNo: i + 1, _total: total };
    const slide = pres.addSlide();
    RENDERERS[def.type](pres, slide, def);
  }

  const output = options.output || "consulting-output.pptx";
  await pres.writeFile({ fileName: output });
  return output;
}

module.exports = {
  createPresentation,
  theme,
  layouts: Object.keys(RENDERERS),
};
