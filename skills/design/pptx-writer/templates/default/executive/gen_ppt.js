/**
 * Executive Boardroom template generator (pptx-writer)
 *
 * Contract: module.exports = { createPresentation, theme, layouts }
 *   createPresentation(content, options) -> Promise<string> output file path
 *   content structure: see references/content-schema.md
 *   options.output overrides the output path
 *
 * Visual language: deep navy 16243D + gold C9A227; Cambria serif headings + Calibri body;
 * dark-light sandwich (dark cover/closing, light content pages); oversized ghost numbers
 * as the section motif; no decorative bars.
 */

"use strict";

const pptxgen = require("pptxgenjs");
const fs = require("fs");
const path = require("path");

const theme = {
  colors: {
    primary: "16243D", accent: "C9A227",
    bgDark: "16243D", bgLight: "FFFFFF",
    text: "1F2937", textOnDark: "FFFFFF",
    textMuted: "6B7280", textOnDarkMuted: "A9B4C6",
    surface: "F7F9FC", ghost: "EDF1F6", gridline: "E5E7EB",
  },
  fonts: { heading: "Cambria", body: "Calibri" },
  sizes: { h1: 38, h2: 24, h3: 18, body: 14, small: 11 },
  page: { w: 10, h: 5.625, margin: 0.5 },
};

const layouts = {
  cover: "Full-bleed deep navy background + gold kicker + serif white title, centered",
  agenda: "Gold serif numbers + topic list (two columns beyond 6 items)",
  section: "Oversized ghost number on the right (serif, light gray) + title on the left",
  content: "Title + bullet list / 2-column card grid (blocks)",
  two_column: "Text left, visual right (native chart / KPI / list)",
  data: "KPI big-number row (serif navy + gold deltas) + optional chart",
  timeline: "Horizontal numbered dots + connector line + step descriptions",
  layouts: "Full-bleed deep navy background + serif thank-you + contact info",
  image_text: "Title + one column text/bullets, one column image (side left/right, caption, cover/contain fit)",
  full_image: "Full-bleed image page; optional white title/caption on a translucent scrim",
};

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

function shadow() {
  return { type: "outer", angle: 90, offset: 2, opacity: 0.12, color: "1F2937", blur: 6 };
}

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

function bullets(items, opts) {
  return (items || []).map((t, i) => ({
    text: String(t),
    options: { bullet: true, breakLine: i < items.length - 1 },
  }));
}

function footerBar(slide, text, dark) {
  slide.addText(text || "", {
    x: 0.5, y: 5.12, w: 9, h: 0.3, margin: 0,
    fontFace: theme.fonts.body, fontSize: 9,
    color: dark ? theme.colors.textOnDarkMuted : theme.colors.textMuted,
  });
}

function pageNum(slide, n) {
  slide.addText(String(n), {
    x: 9.3, y: 5.12, w: 0.3, h: 0.3, margin: 0, align: "right",
    fontFace: theme.fonts.body, fontSize: 9, color: theme.colors.textMuted,
  });
}

function addChart(pres, slide, chart, box) {
  if (!chart || !chart.labels) return false;
  const common = {
    x: box.x, y: box.y, w: box.w, h: box.h,
    chartColors: [theme.colors.accent],
    showTitle: false, showValue: true,
    dataLabelColor: theme.colors.textMuted, dataLabelFontSize: 9,
    catAxisLabelColor: theme.colors.textMuted, catAxisLabelFontSize: 10,
    valAxisLabelColor: theme.colors.textMuted, valAxisLabelFontSize: 10,
    valGridLine: { color: theme.colors.gridline, size: 1 },
    catGridLine: { style: "none" },
    showLegend: false,
  };
  const series = [{ name: chart.title || "Data", labels: chart.labels, values: chart.values }];
  if (chart.type === "line") {
    slide.addChart(pres.ChartType.line, series, Object.assign(common, {
      lineDataSymbol: "circle", lineDataSymbolSize: 6, lineSize: 2,
      chartColors: [theme.colors.primary],
    }));
  } else if (chart.type === "doughnut") {
    slide.addChart(pres.ChartType.doughnut, series, Object.assign(common, {
      holeSize: 60, showValue: false, showPercent: true,
      dataLabelColor: theme.colors.textOnDark, showLegend: true, legendPos: "b",
      legendColor: theme.colors.textMuted, legendFontSize: 10,
      chartColors: [theme.colors.primary, theme.colors.accent, "5B708C", "A9B4C6"],
    }));
  } else {
    slide.addChart(pres.ChartType.bar, series, Object.assign(common, {
      dataLabelPosition: "outEnd", barGapWidthPct: 60,
      chartColors: [theme.colors.primary],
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
// Slide builders
// ---------------------------------------------------------------------------

function coverSlide(pres, slide, def, content) {
  const m = content.meta || {};
  slide.addShape(pres.ShapeType.rect, {
    x: 0, y: 0, w: theme.page.w, h: theme.page.h, fill: { color: theme.colors.bgDark },
  });
  const kicker = [m.date, m.author].filter(Boolean).join("  ·  ").toUpperCase();
  if (kicker) {
    slide.addText(kicker, {
      x: 0.5, y: 1.05, w: 9, h: 0.35, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: 11, color: theme.colors.accent, charSpacing: 3,
    });
  }
  slide.addText(def.title || m.title || "Presentation", {
    x: 0.8, y: 1.9, w: 8.4, h: 1.4, margin: 0, align: "center", valign: "middle",
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h1, bold: true, color: theme.colors.textOnDark,
  });
  if (def.subtitle || m.subtitle) {
    slide.addText(def.subtitle || m.subtitle, {
      x: 1.5, y: 3.4, w: 7, h: 0.5, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: 15, color: theme.colors.textOnDarkMuted,
    });
  }
  if (def.footer || m.footer) {
    slide.addText(def.footer || m.footer, {
      x: 0.5, y: 4.9, w: 9, h: 0.3, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: 10, color: "8A96AB",
    });
  }
}

function agendaSlide(pres, slide, def) {
  const items = (def.items || []).map((it) =>
    typeof it === "string" ? { title: it } : it
  );
  slide.addText(def.title || "Agenda", {
    x: 0.5, y: 0.45, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.primary,
  });
  const twoCol = items.length > 6;
  const colH = twoCol ? Math.ceil(items.length / 2) : items.length;
  items.forEach((it, i) => {
    const col = twoCol ? Math.floor(i / colH) : 0;
    const row = twoCol ? i % colH : i;
    const x = 0.5 + col * 4.7;
    const y = 1.5 + row * 0.62;
    slide.addText(String(i + 1).padStart(2, "0"), {
      x, y, w: 0.55, h: 0.4, margin: 0,
      fontFace: theme.fonts.heading, fontSize: 16, bold: true, color: theme.colors.accent,
    });
    slide.addText(it.title, {
      x: x + 0.6, y, w: 3.9, h: 0.4, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: 15, color: theme.colors.text,
    });
    if (it.desc) {
      slide.addText(it.desc, {
        x: x + 0.6, y: y + 0.3, w: 3.9, h: 0.3, margin: 0,
        fontFace: theme.fonts.body, fontSize: 10.5, color: theme.colors.textMuted,
      });
    }
  });
}

let sectionCounter = 0;
function sectionSlide(pres, slide, def) {
  sectionCounter += 1;
  slide.addText(String(sectionCounter).padStart(2, "0"), {
    x: 5.2, y: 1.0, w: 4.5, h: 3.6, margin: 0, align: "right",
    fontFace: theme.fonts.heading, fontSize: 200, bold: true, color: theme.colors.ghost,
  });
  slide.addText("SECTION " + String(sectionCounter).padStart(2, "0"), {
    x: 0.55, y: 2.2, w: 4, h: 0.3, margin: 0,
    fontFace: theme.fonts.body, fontSize: 10, color: theme.colors.accent, charSpacing: 3,
  });
  slide.addText(def.title || "", {
    x: 0.55, y: 2.55, w: 5.4, h: 0.9, margin: 0, valign: "top",
    fontFace: theme.fonts.heading, fontSize: 30, bold: true, color: theme.colors.primary,
  });
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 0.55, y: 3.5, w: 5.2, h: 0.5, margin: 0,
      fontFace: theme.fonts.body, fontSize: 13, color: theme.colors.textMuted,
    });
  }
}

function contentSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.45, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.primary,
  });
  if (def.blocks && def.blocks.length) {
    const n = def.blocks.length;
    const cols = n >= 4 ? 2 : n;
    const cardW = (9 - (cols - 1) * 0.35) / cols;
    const rows = Math.ceil(n / cols);
    const cardH = Math.min(1.55, (3.4 - (rows - 1) * 0.3) / rows);
    def.blocks.forEach((b, i) => {
      const cx = 0.5 + (i % cols) * (cardW + 0.35);
      const cy = 1.5 + Math.floor(i / cols) * (cardH + 0.3);
      slide.addShape(pres.ShapeType.roundRect, {
        x: cx, y: cy, w: cardW, h: cardH, rectRadius: 0.06,
        fill: { color: theme.colors.surface }, line: { type: "none" },
      });
      slide.addText(b.header || "", {
        x: cx + 0.25, y: cy + 0.18, w: cardW - 0.5, h: 0.35, margin: 0,
        fontFace: theme.fonts.body, fontSize: theme.sizes.h3 - 3, bold: true, color: theme.colors.primary,
      });
      slide.addText(b.text || "", {
        x: cx + 0.25, y: cy + 0.55, w: cardW - 0.5, h: cardH - 0.7, margin: 0, valign: "top",
        fontFace: theme.fonts.body, fontSize: 11.5, color: theme.colors.textMuted,
      });
    });
  } else if (def.bullets && def.bullets.length) {
    slide.addText(bullets(def.bullets), {
      x: 0.6, y: 1.6, w: 8.8, h: 3.3, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body + 1, color: theme.colors.text,
      paraSpaceAfter: 12,
    });
  }
  if (def.note) {
    slide.addText(def.note, {
      x: 0.6, y: 4.55, w: 8.8, h: 0.4, margin: 0, italic: true,
      fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.textMuted,
    });
  }
}

function twoColumnSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.45, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.primary,
  });
  const left = def.left || {};
  const right = def.right || {};
  // Left column
  if (left.bullets && left.bullets.length) {
    slide.addText(bullets(left.bullets), {
      x: 0.6, y: 1.6, w: 4.1, h: 3.3, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.text, paraSpaceAfter: 10,
    });
  } else if (left.text) {
    slide.addText(left.text, {
      x: 0.6, y: 1.6, w: 4.1, h: 3.3, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.text, lineSpacingMultiple: 1.25,
    });
  }
  // Right column
  if (right.chart) {
    addChart(pres, slide, right.chart, { x: 5.1, y: 1.5, w: 4.3, h: 3.5 });
  } else if (right.kpis && right.kpis.length) {
    cap(right.kpis, 3, "two_column.right.kpis", def).forEach((k, i) => {
      const y = 1.6 + i * 1.1;
      slide.addText(k.value, {
        x: 5.1, y, w: 4.3, h: 0.55, margin: 0,
        fontFace: theme.fonts.heading, fontSize: 30, bold: true, color: theme.colors.primary,
      });
      slide.addText(k.label + (k.change ? "   " + k.change : ""), {
        x: 5.1, y: y + 0.55, w: 4.3, h: 0.3, margin: 0,
        fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: k.change ? theme.colors.accent : theme.colors.textMuted,
      });
    });
  } else if (right.bullets && right.bullets.length) {
    slide.addText(bullets(right.bullets), {
      x: 5.1, y: 1.6, w: 4.1, h: 3.3, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.text, paraSpaceAfter: 10,
    });
  }
}

function dataSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.45, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.primary,
  });
  const kpis = cap(def.kpis, 4, "data.kpis", def);
  const kw = kpis.length ? 9 / kpis.length : 0;
  kpis.forEach((k, i) => {
    const x = 0.5 + i * kw;
    slide.addText(k.value, {
      x, y: 1.35, w: kw, h: 0.75, margin: 0, align: "center",
      fontFace: theme.fonts.heading, fontSize: 34, bold: true, color: theme.colors.primary,
    });
    slide.addText(k.label, {
      x, y: 2.12, w: kw, h: 0.3, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.textMuted,
    });
    if (k.change) {
      slide.addText(k.change, {
        x, y: 2.42, w: kw, h: 0.3, margin: 0, align: "center", bold: true,
        fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.accent,
      });
    }
  });
  if (def.chart) {
    addChart(pres, slide, def.chart, { x: 1.2, y: 2.95, w: 7.6, h: 2.3 });
  }
}

function timelineSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.45, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.primary,
  });
  const steps = cap(def.steps, 5, "timeline.steps", def);
  const n = Math.max(steps.length, 1);
  const span = 8.4;
  const stepW = span / n;
  const cy = 2.35; // circle center y
  if (n > 1) {
    slide.addShape(pres.ShapeType.line, {
      x: 0.8 + stepW / 2, y: cy, w: span - stepW, h: 0,
      line: { color: theme.colors.gridline, width: 1.5 },
    });
  }
  steps.forEach((s, i) => {
    const cx = 0.8 + i * stepW + stepW / 2 - 0.21;
    if (s.date) {
      slide.addText(s.date, {
        x: cx - 0.6, y: 1.55, w: 1.42, h: 0.3, margin: 0, align: "center",
        fontFace: theme.fonts.body, fontSize: 10, color: theme.colors.accent, bold: true,
      });
    }
    slide.addShape(pres.ShapeType.ellipse, {
      x: cx, y: cy - 0.21, w: 0.42, h: 0.42, fill: { color: theme.colors.primary },
    });
    slide.addText(String(i + 1), {
      x: cx, y: cy - 0.21, w: 0.42, h: 0.42, margin: 0, align: "center", valign: "middle",
      fontFace: theme.fonts.body, fontSize: 13, bold: true, color: theme.colors.textOnDark,
    });
    slide.addText(s.title || "", {
      x: cx - stepW / 2 + 0.21, y: 2.85, w: stepW - 0.42, h: 0.4, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: 13.5, bold: true, color: theme.colors.text,
    });
    if (s.desc) {
      slide.addText(s.desc, {
        x: cx - stepW / 2 + 0.21, y: 3.28, w: stepW - 0.42, h: 1.1, margin: 0, align: "center", valign: "top",
        fontFace: theme.fonts.body, fontSize: 10.5, color: theme.colors.textMuted,
      });
    }
  });
}

function closingSlide(pres, slide, def, content) {
  const m = content.meta || {};
  slide.addShape(pres.ShapeType.rect, {
    x: 0, y: 0, w: theme.page.w, h: theme.page.h, fill: { color: theme.colors.bgDark },
  });
  slide.addText(def.title || "Thank You", {
    x: 0.8, y: 1.95, w: 8.4, h: 1.0, margin: 0, align: "center", valign: "middle",
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h1, bold: true, color: theme.colors.textOnDark,
  });
  if (def.contact) {
    slide.addText(def.contact, {
      x: 1.5, y: 3.2, w: 7, h: 0.4, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: 13, color: theme.colors.textOnDarkMuted,
    });
  }
  const footer = def.footer || m.footer;
  if (footer) {
    slide.addText(footer, {
      x: 0.5, y: 4.9, w: 9, h: 0.3, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: 10, color: "8A96AB",
    });
  }
}

// ---------------------------------------------------------------------------
// Image slide builders (image_text / full_image)
// ---------------------------------------------------------------------------

function imageTextSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.45, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.primary,
  });
  const PW = theme.page.w;
  const MX = theme.page.margin;
  const TOP = 1.5;
  const BOT = 5.0; // content bottom above the footer baseline (5.12)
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
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.text, lineSpacingMultiple: 1.25,
    });
  }
  if (def.bullets && def.bullets.length) {
    slide.addText(bullets(def.bullets), {
      x: txtX + 0.1, y: def.text ? TOP + 1.8 : TOP, w: colW - 0.2, h: BOT - TOP - (def.text ? 1.8 : 0), margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.text, paraSpaceAfter: 10,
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
      x: 0, y: 0, w: PW, h: PH, fill: { color: theme.colors.ghost }, line: { type: "none" },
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
  laneFills: ["F7F9FC", "EDF1F6", "E5E7EB"],
  node: { fill: "FFFFFF", border: "16243D", text: "1F2937",
          storeFill: "FFF8E8", storeBorder: "C9A227",
          externalBorder: "6B7280", externalText: "6B7280",
          decisionFill: "FFF8E8", decisionBorder: "C9A227" },
  edge: { color: "6B7280", label: "6B7280", width: 1.25 },
  poster: { band: "16243D", bandText: "FFFFFF", divider: "C9A227", footFill: "EDF1F6", footText: "6B7280" },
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
    x: 0.5, y: 0.45, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.primary,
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
// Main entry
// ---------------------------------------------------------------------------

function createPresentation(content, options) {
  options = options || {};
  CONTENT_DIR = options.contentDir || process.cwd();
  const pres = new pptxgen();
  pres.layout = "LAYOUT_16x9";
  const m = content.meta || {};
  if (m.author) pres.author = m.author;
  if (m.title) pres.title = m.title;
  pres.subject = m.subtitle || "";

  const builders = {
    cover: coverSlide, agenda: agendaSlide, section: sectionSlide,
    content: contentSlide, two_column: twoColumnSlide, data: dataSlide,
    timeline: timelineSlide, image_text: imageTextSlide, full_image: fullImageSlide,
    diagram: diagramSlide, poster: posterSlide,
    closing: closingSlide,
  };

  let num = 0;
  sectionCounter = 0;
  (content.slides || []).forEach((def) => {
    const slide = pres.addSlide();
    num += 1;
    const builder = builders[def.type] || contentSlide; // unknown slide types fall back to content
    builder(pres, slide, { ...def, _pageNo: num }, content); // _pageNo lets capacity warnings name the page
    if (def.type !== "cover" && def.type !== "closing" && def.type !== "full_image" && def.type !== "poster") {
      footerBar(slide, m.footer, false);
      pageNum(slide, num);
    }
  });

  const out = options.output || "output.pptx";
  return pres.writeFile({ fileName: out }).then(() => out);
}

module.exports = { createPresentation, theme, layouts };
