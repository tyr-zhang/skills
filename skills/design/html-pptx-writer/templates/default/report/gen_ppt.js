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
    right.kpis.slice(0, 3).forEach((k, i) => {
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
  const kpis = (def.kpis || []).slice(0, 4);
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
    image_text: imageTextSlide, full_image: fullImageSlide, closing: closingSlide,
  };

  let num = 0;
  sectionCounter = 0;
  (content.slides || []).forEach((def) => {
    const slide = pres.addSlide();
    num += 1;
    const builder = builders[def.type] || contentSlide;
    builder(pres, slide, def, content);
    if (def.type !== "cover" && def.type !== "closing" && def.type !== "full_image") {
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
