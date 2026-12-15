/**
 * Data Report template generator (pptx-writer)
 *
 * Contract: module.exports = { createPresentation, theme, layouts }
 *   createPresentation(content, options) -> Promise<string>
 *
 * Visual language: light F8FAFC base + teal 0F766E; high information density;
 * white data cards + teal tint accents; native charts are first-class citizens; no decorative bars.
 */

"use strict";

const pptxgen = require("pptxgenjs");
const fs = require("fs");
const path = require("path");

const theme = {
  colors: {
    primary: "0F766E", secondary: "14B8A6", accent: "0D9488",
    bgDark: "134E4A", bgLight: "F8FAFC",
    text: "1E293B", textOnDark: "FFFFFF",
    textMuted: "64748B", textOnDarkMuted: "99B8B4",
    surface: "FFFFFF", tint: "E6F4F2", gridline: "E2E8F0",
  },
  fonts: { heading: "Calibri", body: "Calibri" },
  sizes: { h1: 36, h2: 24, h3: 16, body: 13, small: 11 },
  page: { w: 10, h: 5.625, margin: 0.5 },
};

const layouts = {
  cover: "Teal dark full-bleed + white title + data-report style subtitle",
  agenda: "Contents list with teal square numbers",
  section: "Light base + bold teal title + tint block backdrop",
  content: "Title + bullets / data card grid (blocks)",
  two_column: "Text left, chart right; charts default to a table-like grid",
  data: "KPI white cards in a row + chart (the star of the data page)",
  comparison: "White-card comparison left/right + tint headers",
  image_text: "Title + one column text/bullets, one column image (side left/right, caption, cover/contain fit)",
  full_image: "Full-bleed image page; optional white title/caption on a translucent scrim",
  closing: "Teal dark full-bleed + report sign-off",
};

// ---------------------------------------------------------------------------

// Page capacity guard. A list longer than the page can hold is cut here — say so,
// because a silent cut drops the author's content with no signal at all.
function cap(list, n, what, def) {
  const arr = list || [];
  if (arr.length > n) {
    const page = def && def._pageNo ? `slide ${def._pageNo} — ` : "";
    console.warn(`page capacity: ${page}${what} has ${arr.length} items but this page holds ${n}; the extra ${arr.length - n} are not rendered. Split the page or choose another page type.`);
  }
  return arr.slice(0, n);
}

function bullets(items) {
  return (items || []).map((t, i) => ({
    text: String(t),
    options: { bullet: true, breakLine: i < items.length - 1 },
  }));
}

function cardShadow() {
  return { type: "outer", angle: 90, offset: 1.5, opacity: 0.1, color: "0F766E", blur: 4 };
}

function addChart(pres, slide, chart, box) {
  if (!chart || !chart.labels) return false;
  const common = {
    x: box.x, y: box.y, w: box.w, h: box.h,
    chartColors: [theme.colors.primary, theme.colors.secondary, "94A3B8", "F59E0B", "64748B"],
    showTitle: false, showValue: true,
    dataLabelColor: theme.colors.textMuted, dataLabelFontSize: 9,
    catAxisLabelColor: theme.colors.textMuted, catAxisLabelFontSize: 10,
    valAxisLabelColor: theme.colors.textMuted, valAxisLabelFontSize: 10,
    valGridLine: { color: theme.colors.gridline, size: 1 },
    catGridLine: { style: "none" },
    showLegend: false,
  };
  const series = [{ name: chart.title || "Value", labels: chart.labels, values: chart.values }];
  if (chart.type === "line") {
    slide.addChart(pres.ChartType.line, series, Object.assign(common, {
      lineDataSymbol: "circle", lineDataSymbolSize: 5, lineSize: 2.25,
    }));
  } else if (chart.type === "doughnut") {
    slide.addChart(pres.ChartType.doughnut, series, Object.assign(common, {
      holeSize: 58, showValue: false, showPercent: true,
      dataLabelColor: theme.colors.textOnDark, showLegend: true, legendPos: "b",
      legendColor: theme.colors.textMuted, legendFontSize: 10,
    }));
  } else {
    slide.addChart(pres.ChartType.bar, series, Object.assign(common, {
      dataLabelPosition: "outEnd", barGapWidthPct: 40,
    }));
  }
  return true;
}

// ---------------------------------------------------------------------------
// Content image loading (image_text / full_image)
// ---------------------------------------------------------------------------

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
    fill: { color: theme.colors.surface }, line: { color: theme.colors.gridline, width: 0.75 },
  });
  slide.addText("image unavailable: " + path.basename(String(src || "")), {
    x: box.x, y: box.y + box.h / 2 - 0.2, w: box.w, h: 0.4, margin: 0, align: "center",
    fontFace: theme.fonts.body, fontSize: theme.sizes.small, italic: true, color: theme.colors.textMuted,
  });
}

// ---------------------------------------------------------------------------

function coverSlide(pres, slide, def, content) {
  const m = content.meta || {};
  slide.addShape(pres.ShapeType.rect, {
    x: 0, y: 0, w: theme.page.w, h: theme.page.h, fill: { color: theme.colors.bgDark },
  });
  if (m.date) {
    slide.addText(String(m.date).toUpperCase(), {
      x: 0.6, y: 0.9, w: 8.8, h: 0.35, margin: 0,
      fontFace: theme.fonts.body, fontSize: 12, color: theme.colors.secondary, charSpacing: 2, bold: true,
    });
  }
  slide.addText(def.title || m.title || "Data Report", {
    x: 0.6, y: 1.75, w: 8.8, h: 1.1, margin: 0, valign: "middle",
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h1, bold: true, color: theme.colors.textOnDark,
  });
  if (def.subtitle || m.subtitle) {
    slide.addText(def.subtitle || m.subtitle, {
      x: 0.6, y: 2.95, w: 8.2, h: 0.45, margin: 0,
      fontFace: theme.fonts.body, fontSize: 15, color: theme.colors.textOnDarkMuted,
    });
  }
  if (m.author) {
    slide.addText("Prepared by: " + m.author + (m.footer ? "    |    " + m.footer : ""), {
      x: 0.6, y: 4.85, w: 8.8, h: 0.3, margin: 0,
      fontFace: theme.fonts.body, fontSize: 10.5, color: theme.colors.textOnDarkMuted,
    });
  }
}

function agendaSlide(pres, slide, def) {
  const items = (def.items || []).map((it) => (typeof it === "string" ? { title: it } : it));
  slide.addText(def.title || "Contents", {
    x: 0.5, y: 0.45, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.text,
  });
  const twoCol = items.length > 6;
  const colH = twoCol ? Math.ceil(items.length / 2) : items.length;
  items.slice(0, twoCol ? 12 : 8).forEach((it, i) => {
    const col = twoCol ? Math.floor(i / colH) : 0;
    const row = twoCol ? i % colH : i;
    const x = 0.5 + col * 4.7;
    const y = 1.45 + row * 0.56;
    slide.addShape(pres.ShapeType.rect, {
      x, y: y + 0.08, w: 0.26, h: 0.26, fill: { color: theme.colors.primary },
    });
    slide.addText(String(i + 1), {
      x, y: y + 0.08, w: 0.26, h: 0.26, margin: 0, align: "center", valign: "middle",
      fontFace: theme.fonts.body, fontSize: 10, bold: true, color: theme.colors.textOnDark,
    });
    slide.addText(it.title, {
      x: x + 0.42, y, w: 3.9, h: 0.42, margin: 0, valign: "middle",
      fontFace: theme.fonts.body, fontSize: 14, color: theme.colors.text,
    });
  });
}

let sectionCounter = 0;
function sectionSlide(pres, slide, def) {
  sectionCounter += 1;
  slide.addShape(pres.ShapeType.rect, {
    x: 0, y: 0, w: theme.page.w, h: theme.page.h, fill: { color: theme.colors.bgLight },
  });
  slide.addShape(pres.ShapeType.rect, {
    x: 0, y: 1.55, w: theme.page.w, h: 2.5, fill: { color: theme.colors.tint },
  });
  slide.addText("0" + sectionCounter, {
    x: 0.6, y: 1.75, w: 2, h: 1.1, margin: 0,
    fontFace: theme.fonts.heading, fontSize: 60, bold: true, color: theme.colors.secondary,
  });
  slide.addText(def.title || "", {
    x: 2.7, y: 1.85, w: 6.6, h: 0.9, margin: 0, valign: "middle",
    fontFace: theme.fonts.heading, fontSize: 28, bold: true, color: theme.colors.primary,
  });
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 2.7, y: 2.8, w: 6.4, h: 0.5, margin: 0,
      fontFace: theme.fonts.body, fontSize: 12.5, color: theme.colors.textMuted,
    });
  }
}

function contentSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.4, w: 9, h: 0.55, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.text,
  });
  if (def.blocks && def.blocks.length) {
    const n = def.blocks.length;
    const cols = n >= 4 ? 2 : n;
    const cardW = (9 - (cols - 1) * 0.3) / cols;
    const rows = Math.ceil(n / cols);
    const cardH = Math.min(1.6, (3.4 - (rows - 1) * 0.3) / rows);
    def.blocks.forEach((b, i) => {
      const cx = 0.5 + (i % cols) * (cardW + 0.3);
      const cy = 1.45 + Math.floor(i / cols) * (cardH + 0.3);
      slide.addShape(pres.ShapeType.roundRect, {
        x: cx, y: cy, w: cardW, h: cardH, rectRadius: 0.05,
        fill: { color: theme.colors.surface }, line: { type: "none" }, shadow: cardShadow(),
      });
      slide.addText(b.header || "", {
        x: cx + 0.22, y: cy + 0.16, w: cardW - 0.44, h: 0.34, margin: 0,
        fontFace: theme.fonts.heading, fontSize: theme.sizes.h3 - 1, bold: true, color: theme.colors.primary,
      });
      slide.addText(b.text || "", {
        x: cx + 0.22, y: cy + 0.52, w: cardW - 0.44, h: cardH - 0.66, margin: 0, valign: "top",
        fontFace: theme.fonts.body, fontSize: 11, color: theme.colors.textMuted,
      });
    });
  } else if (def.bullets && def.bullets.length) {
    slide.addText(bullets(def.bullets), {
      x: 0.6, y: 1.5, w: 8.8, h: 3.3, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body + 1, color: theme.colors.text, paraSpaceAfter: 10,
    });
  }
  if (def.note) {
    slide.addText(def.note, {
      x: 0.6, y: 4.6, w: 8.8, h: 0.35, margin: 0, italic: true,
      fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.textMuted,
    });
  }
}

function twoColumnSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.4, w: 9, h: 0.55, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.text,
  });
  const left = def.left || {};
  const right = def.right || {};
  if (left.bullets && left.bullets.length) {
    slide.addText(bullets(left.bullets), {
      x: 0.6, y: 1.5, w: 4.1, h: 3.3, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body + 0.5, color: theme.colors.text, paraSpaceAfter: 9,
    });
  } else if (left.text) {
    slide.addText(left.text, {
      x: 0.6, y: 1.5, w: 4.1, h: 3.3, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.text, lineSpacingMultiple: 1.2,
    });
  }
  if (right.chart) {
    // Chart on a white card (report feel)
    slide.addShape(pres.ShapeType.roundRect, {
      x: 5.0, y: 1.4, w: 4.5, h: 3.7, rectRadius: 0.05,
      fill: { color: theme.colors.surface }, line: { type: "none" }, shadow: cardShadow(),
    });
    addChart(pres, slide, right.chart, { x: 5.25, y: 1.65, w: 4.0, h: 3.2 });
  } else if (right.kpis && right.kpis.length) {
    cap(right.kpis, 3, "two_column.right.kpis", def).forEach((k, i) => {
      const y = 1.5 + i * 1.15;
      slide.addShape(pres.ShapeType.roundRect, {
        x: 5.0, y, w: 4.5, h: 1.0, rectRadius: 0.05,
        fill: { color: theme.colors.surface }, line: { type: "none" }, shadow: cardShadow(),
      });
      slide.addText(k.value, {
        x: 5.25, y: y + 0.12, w: 2.2, h: 0.5, margin: 0,
        fontFace: theme.fonts.heading, fontSize: 26, bold: true, color: theme.colors.primary,
      });
      slide.addText(k.label, {
        x: 5.25, y: y + 0.62, w: 2.9, h: 0.3, margin: 0,
        fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.textMuted,
      });
      if (k.change) {
        slide.addText(k.change, {
          x: 7.9, y: y + 0.12, w: 1.4, h: 0.5, margin: 0, align: "right",
          fontFace: theme.fonts.heading, fontSize: 15, bold: true, color: theme.colors.accent,
        });
      }
    });
  } else if (right.bullets && right.bullets.length) {
    slide.addText(bullets(right.bullets), {
      x: 5.1, y: 1.5, w: 4.1, h: 3.3, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body + 0.5, color: theme.colors.text, paraSpaceAfter: 9,
    });
  }
}

function dataSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.4, w: 9, h: 0.55, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.text,
  });
  const kpis = cap(def.kpis, 4, "data.kpis", def);
  const kw = kpis.length ? (9 - (kpis.length - 1) * 0.3) / kpis.length : 0;
  kpis.forEach((k, i) => {
    const x = 0.5 + i * (kw + 0.3);
    slide.addShape(pres.ShapeType.roundRect, {
      x, y: 1.3, w: kw, h: 1.5, rectRadius: 0.05,
      fill: { color: theme.colors.surface }, line: { type: "none" }, shadow: cardShadow(),
    });
    slide.addText(k.value, {
      x: x + 0.15, y: 1.45, w: kw - 0.3, h: 0.6, margin: 0,
      fontFace: theme.fonts.heading, fontSize: 27, bold: true, color: theme.colors.primary,
    });
    slide.addText(k.label, {
      x: x + 0.15, y: 2.08, w: kw - 0.3, h: 0.28, margin: 0,
      fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.textMuted,
    });
    if (k.change) {
      slide.addText(k.change, {
        x: x + 0.15, y: 2.36, w: kw - 0.3, h: 0.28, margin: 0, bold: true,
        fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.accent,
      });
    }
  });
  if (def.chart) {
    slide.addShape(pres.ShapeType.roundRect, {
      x: 0.5, y: 3.0, w: 9, h: 2.2, rectRadius: 0.05,
      fill: { color: theme.colors.surface }, line: { type: "none" }, shadow: cardShadow(),
    });
    addChart(pres, slide, def.chart, { x: 0.85, y: 3.2, w: 8.3, h: 1.8 });
  }
}

function comparisonSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.4, w: 9, h: 0.55, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.text,
  });
  const left = def.left || { title: "Current Period", items: [] };
  const right = def.right || { title: "Previous Period", items: [] };
  [
    { side: left, x: 0.5 },
    { side: right, x: 5.35 },
  ].forEach(({ side, x }) => {
    const cardW = 4.15;
    slide.addShape(pres.ShapeType.roundRect, {
      x, y: 1.35, w: cardW, h: 3.55, rectRadius: 0.05,
      fill: { color: theme.colors.surface }, line: { type: "none" }, shadow: cardShadow(),
    });
    // tint header
    slide.addShape(pres.ShapeType.roundRect, {
      x, y: 1.35, w: cardW, h: 0.55, rectRadius: 0.05, fill: { color: theme.colors.tint },
    });
    slide.addText(side.title || "", {
      x: x + 0.25, y: 1.35, w: cardW - 0.5, h: 0.55, margin: 0, valign: "middle",
      fontFace: theme.fonts.heading, fontSize: 15, bold: true, color: theme.colors.primary,
    });
    slide.addText(bullets(side.items), {
      x: x + 0.3, y: 2.1, w: cardW - 0.6, h: 2.6, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: 12, color: theme.colors.text, paraSpaceAfter: 8,
    });
  });
}

function closingSlide(pres, slide, def, content) {
  const m = content.meta || {};
  slide.addShape(pres.ShapeType.rect, {
    x: 0, y: 0, w: theme.page.w, h: theme.page.h, fill: { color: theme.colors.bgDark },
  });
  slide.addText(def.title || "End of Report", {
    x: 0.8, y: 2.0, w: 8.4, h: 0.9, margin: 0, align: "center", valign: "middle",
    fontFace: theme.fonts.heading, fontSize: 32, bold: true, color: theme.colors.textOnDark,
  });
  if (def.contact) {
    slide.addText(def.contact, {
      x: 1.5, y: 3.1, w: 7, h: 0.4, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: 13, color: theme.colors.textOnDarkMuted,
    });
  }
  const footer = def.footer || m.footer;
  if (footer) {
    slide.addText(footer, {
      x: 0.5, y: 4.9, w: 9, h: 0.3, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: 10, color: theme.colors.textOnDarkMuted,
    });
  }
}

// ---------------------------------------------------------------------------
// Image slide builders (image_text / full_image)
// ---------------------------------------------------------------------------

function imageTextSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.4, w: 9, h: 0.55, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.text,
  });
  const PW = theme.page.w;
  const MX = theme.page.margin;
  const TOP = 1.5;
  const BOT = 5.0; // content bottom above the page-number baseline (5.12)
  const GAP = 0.35;
  const imgObj = typeof def.image === "string" ? { src: def.image } : def.image || {};
  const caption = imgObj.caption || "";
  const hasText = !!(def.text || (def.bullets && def.bullets.length));
  const colW = hasText ? (PW - 2 * MX - GAP) / 2 : PW - 2 * MX;
  // reserve caption row and conclusion clearance so they never collide
  const imgH = BOT - TOP - (caption ? 0.3 : 0) - (def.conclusion ? 0.45 : 0);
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
      x: imgX, y: TOP + imgH + 0.05, w: colW, h: 0.26, margin: 0,
      fontFace: theme.fonts.body, fontSize: theme.sizes.small, italic: true, color: theme.colors.textMuted,
    });
  }
  if (def.text) {
    slide.addText(def.text, {
      x: txtX, y: TOP, w: colW, h: 1.6, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.text, lineSpacingMultiple: 1.2,
    });
  }
  if (def.bullets && def.bullets.length) {
    slide.addText(bullets(def.bullets), {
      x: txtX + 0.1, y: def.text ? TOP + 1.8 : TOP, w: colW - 0.2, h: BOT - TOP - (def.text ? 1.8 : 0), margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body + 0.5, color: theme.colors.text, paraSpaceAfter: 9,
    });
  }
  if (def.conclusion) {
    slide.addText(def.conclusion, {
      x: MX, y: BOT - 0.42, w: PW - 2 * MX, h: 0.38, margin: 0, valign: "middle", bold: true,
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.accent,
    });
  }
  if (def.source) {
    slide.addText("Source: " + def.source, {
      x: MX, y: def.conclusion ? BOT - 0.75 : BOT - 0.28, w: PW - 2 * MX, h: 0.24, margin: 0, italic: true,
      fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.textMuted,
    });
  }
  const notes = [def.title, def.text, ...(def.bullets || []), caption].filter(Boolean).join("\n");
  if (notes) slide.addNotes(notes);
}

function fullImageSlide(pres, slide, def) {
  slide.background = { color: theme.colors.bgDark };
  const PW = theme.page.w;
  const PH = theme.page.h;
  const MX = theme.page.margin;
  const imgObj = typeof def.image === "string" ? { src: def.image } : def.image || {};
  const img = loadImageAsset(imgObj.src);
  if (img) {
    addImageFit(pres, slide, img, { x: 0, y: 0, w: PW, h: PH, fit: imgObj.fit });
  } else {
    slide.addShape(pres.ShapeType.rect, {
      x: 0, y: 0, w: PW, h: PH, fill: { color: theme.colors.tint }, line: { type: "none" },
    });
    slide.addText("image unavailable: " + path.basename(String(imgObj.src || "")), {
      x: PW / 2 - 2.5, y: PH / 2 - 0.2, w: 5, h: 0.4, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: theme.sizes.small, italic: true, color: theme.colors.textMuted,
    });
  }
  const title = def.title || "";
  const caption = def.caption || "";
  const source = def.source || "";
  const hasOverlay = !!(title || caption || source);
  if (hasOverlay) {
    // pptxgenjs has no gradient fills: two stacked translucent bands stand in for the html scrim
    slide.addShape(pres.ShapeType.rect, {
      x: 0, y: PH * 0.42, w: PW, h: PH * 0.3, fill: { color: "000000", transparency: 72 }, line: { type: "none" },
    });
    slide.addShape(pres.ShapeType.rect, {
      x: 0, y: PH * 0.72, w: PW, h: PH * 0.28, fill: { color: "000000", transparency: 42 }, line: { type: "none" },
    });
    if (title) {
      slide.addText(title, {
        x: MX, y: PH - 1.55, w: PW - 2 * MX, h: 0.75, margin: 0, valign: "top",
        fontFace: theme.fonts.heading, fontSize: theme.sizes.h1, bold: true, color: theme.colors.textOnDark,
      });
    }
    if (caption) {
      slide.addText(caption, {
        x: MX, y: PH - 0.76, w: PW - 2 * MX, h: 0.3, margin: 0,
        fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.textOnDarkMuted,
      });
    }
    if (source) {
      slide.addText("Source: " + source, {
        x: MX, y: PH - 0.44, w: PW - 2 * MX, h: 0.26, margin: 0, italic: true,
        fontFace: theme.fonts.body, fontSize: 9, color: theme.colors.textOnDarkMuted,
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
  laneFills: ["E6F4F2", "E2E8F0", "F8FAFC"],
  node: { fill: "FFFFFF", border: "0F766E", text: "1E293B",
          storeFill: "DBEFED", storeBorder: "0D9488",
          externalBorder: "64748B", externalText: "64748B",
          decisionFill: "DBEFED", decisionBorder: "0D9488" },
  edge: { color: "64748B", label: "64748B", width: 1.25 },
  poster: { band: "0F766E", bandText: "FFFFFF", divider: "0D9488", footFill: "E6F4F2", footText: "64748B" },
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
        fontFace: theme.fonts.body, fontSize: theme.sizes.small, italic: true, color: D.edge.label,
      });
    }
  });
}

function diagramSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.4, w: 9, h: 0.55, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.text,
  });
  const g = normalizeDiagram(def);
  const box = { x: 0.5, y: 1.5, w: 9.0, h: def.source ? 3.1 : 3.4 };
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
  if (def.source) {
    slide.addText("Source: " + def.source, {
      x: 0.6, y: 5.12 - 0.3, w: 8.8, h: 0.26, margin: 0, italic: true,
      fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.textMuted,
    });
  }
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
        fill: { color: theme.colors.surface }, line: { color: theme.colors.gridline, width: 0.75 } });
      slide.addText(it[0], { x: x + 0.2, y: box.y + box.h * 0.08, w: cw - 0.4, h: box.h * 0.5, margin: 0,
        fontFace: theme.fonts.heading, fontSize: 24, bold: true, color: theme.colors.primary, valign: "top" });
      slide.addText(it[1] || "", { x: x + 0.2, y: box.y + box.h * 0.58, w: cw - 0.4, h: box.h * 0.3, margin: 0,
        fontFace: theme.fonts.body, fontSize: 10.5, color: theme.colors.textMuted, valign: "top" });
    });
  } else if (b.type === "bullets") {
    let items = b.items || [];
    if (items.length > 6) { warnBudget("bullet items"); items = items.slice(0, 6); }
    slide.addText(bullets(items), {
      x: box.x + 0.08, y: box.y + 0.05, w: box.w - 0.16, h: box.h - 0.1, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: 12, color: theme.colors.text, paraSpaceAfter: 8,
    });
  } else if (b.type === "text") {
    let text = String(b.text || "");
    if (text.length > 240) { warnBudget("text"); text = text.slice(0, 240); }
    slide.addText(text, { x: box.x, y: box.y, w: box.w, h: box.h, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: 12, color: theme.colors.text, lineSpacingMultiple: 1.3 });
  } else if (b.type === "callout") {
    slide.addShape("rect", { x: box.x, y: box.y, w: box.w, h: box.h,
      fill: { color: theme.colors.accent, transparency: 86 }, line: { type: "none" } });
    slide.addShape("rect", { x: box.x, y: box.y, w: 0.06, h: box.h, fill: { color: theme.colors.accent }, line: { type: "none" } });
    slide.addText(b.text || "", { x: box.x + 0.2, y: box.y, w: box.w - 0.4, h: box.h, margin: 0, valign: "middle", bold: true,
      fontFace: theme.fonts.body, fontSize: 13, color: theme.colors.accent });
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
      fontFace: theme.fonts.body, fontSize: theme.sizes.small, italic: true, color: theme.colors.textMuted });
  }
}

function posterSlide(pres, slide, def, content) {
  const PW = theme.page.w, PH = theme.page.h, MX = theme.page.margin;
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

// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------

function createPresentation(content, options) {
  options = options || {};
  CONTENT_DIR = options.contentDir || process.cwd();
  const pres = new pptxgen();
  pres.layout = "LAYOUT_16x9";
  const m = content.meta || {};
  if (m.author) pres.author = m.author;
  if (m.title) pres.title = m.title;

  const builders = {
    cover: coverSlide, agenda: agendaSlide, section: sectionSlide,
    content: contentSlide, two_column: twoColumnSlide, data: dataSlide,
    comparison: comparisonSlide,
    image_text: imageTextSlide, full_image: fullImageSlide,
    diagram: diagramSlide, poster: posterSlide,
    closing: closingSlide,
  };

  let num = 0;
  sectionCounter = 0;
  (content.slides || []).forEach((def) => {
    const slide = pres.addSlide();
    num += 1;
    const builder = builders[def.type] || contentSlide;
    builder(pres, slide, { ...def, _pageNo: num }, content); // _pageNo lets capacity warnings name the page
    if (def.type !== "cover" && def.type !== "closing" && def.type !== "full_image" && def.type !== "poster") {
      slide.addText(String(num), {
        x: 9.3, y: 5.12, w: 0.3, h: 0.3, margin: 0, align: "right",
        fontFace: theme.fonts.body, fontSize: 9, color: theme.colors.textMuted,
      });
    }
  });

  const out = options.output || "output.pptx";
  return pres.writeFile({ fileName: out }).then(() => out);
}

module.exports = { createPresentation, theme, layouts };
