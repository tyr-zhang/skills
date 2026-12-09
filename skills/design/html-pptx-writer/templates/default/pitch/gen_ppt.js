/**
 * Startup Pitch template generator (pptx-writer)
 *
 * Contract: module.exports = { createPresentation, theme, layouts }
 *   createPresentation(content, options) -> Promise<string>
 *
 * Visual language: near-black 111827 + vibrant orange FF6B35 high contrast; Arial bold headlines;
 * oversized numbers (60pt+) telling the growth story; numbered circles as the motif; no decorative bars.
 */

"use strict";

const pptxgen = require("pptxgenjs");

const theme = {
  colors: {
    primary: "111827", accent: "FF6B35",
    bgDark: "111827", bgLight: "FFFFFF",
    text: "1F2937", textOnDark: "FFFFFF",
    textMuted: "6B7280", textOnDarkMuted: "9CA3AF",
    surface: "FFF1EA", ghost: "F3F4F6", gridline: "E5E7EB",
    good: "16A34A",
  },
  fonts: { heading: "Arial", body: "Calibri" },
  sizes: { h1: 40, h2: 26, h3: 18, body: 14, big: 60 },
  page: { w: 10, h: 5.625, margin: 0.5 },
};

const layouts = {
  cover: "Near-black full-bleed + orange big title (left-aligned) + subtitle",
  agenda: "Orange numbered circles + topics, arranged as a narrative",
  section: "Oversized ghost slogan text + small orange label",
  content: "Title + bullets / numbered-circle card grid (blocks)",
  two_column: "Text left, chart / big KPI numbers right",
  data: "Oversized KPI numbers (60pt) + optional chart",
  comparison: "Side-by-side comparison cards + center VS circle",
  closing: "Near-black full-bleed + orange CTA + contact info",
};

// ---------------------------------------------------------------------------

function bullets(items) {
  return (items || []).map((t, i) => ({
    text: String(t),
    options: { bullet: true, breakLine: i < items.length - 1 },
  }));
}

function numCircle(pres, slide, x, y, label, opts) {
  opts = opts || {};
  const d = opts.d || 0.42;
  slide.addShape(pres.ShapeType.ellipse, {
    x, y, w: d, h: d, fill: { color: opts.fill || theme.colors.accent },
  });
  slide.addText(String(label), {
    x, y, w: d, h: d, margin: 0, align: "center", valign: "middle",
    fontFace: theme.fonts.heading, fontSize: opts.fontSize || 13, bold: true,
    color: opts.color || theme.colors.textOnDark,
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
      lineDataSymbol: "circle", lineDataSymbolSize: 7, lineSize: 3,
    }));
  } else if (chart.type === "doughnut") {
    slide.addChart(pres.ChartType.doughnut, series, Object.assign(common, {
      holeSize: 62, showValue: false, showPercent: true,
      dataLabelColor: theme.colors.textOnDark, showLegend: true, legendPos: "b",
      legendColor: theme.colors.textMuted, legendFontSize: 10,
      chartColors: [theme.colors.accent, theme.colors.primary, "9CA3AF", "F59E0B"],
    }));
  } else {
    slide.addChart(pres.ChartType.bar, series, Object.assign(common, {
      dataLabelPosition: "outEnd", barGapWidthPct: 50,
    }));
  }
  return true;
}

// ---------------------------------------------------------------------------

function coverSlide(pres, slide, def, content) {
  const m = content.meta || {};
  slide.addShape(pres.ShapeType.rect, {
    x: 0, y: 0, w: theme.page.w, h: theme.page.h, fill: { color: theme.colors.bgDark },
  });
  if (m.author || m.date) {
    slide.addText([m.author, m.date].filter(Boolean).join("  ·  ").toUpperCase(), {
      x: 0.7, y: 0.65, w: 8.6, h: 0.3, margin: 0,
      fontFace: theme.fonts.body, fontSize: 11, color: theme.colors.textOnDarkMuted, charSpacing: 2,
    });
  }
  slide.addText(def.title || m.title || "Pitch", {
    x: 0.7, y: 1.75, w: 8.6, h: 1.6, margin: 0, valign: "middle",
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h1, bold: true, color: theme.colors.accent,
  });
  if (def.subtitle || m.subtitle) {
    slide.addText(def.subtitle || m.subtitle, {
      x: 0.7, y: 3.45, w: 8.0, h: 0.5, margin: 0,
      fontFace: theme.fonts.body, fontSize: 16, color: theme.colors.textOnDark,
    });
  }
  if (def.footer || m.footer) {
    slide.addText(def.footer || m.footer, {
      x: 0.7, y: 4.95, w: 8.6, h: 0.3, margin: 0,
      fontFace: theme.fonts.body, fontSize: 10, color: theme.colors.textOnDarkMuted,
    });
  }
}

function agendaSlide(pres, slide, def) {
  const items = (def.items || []).map((it) => (typeof it === "string" ? { title: it } : it));
  slide.addText(def.title || "Three things we'll cover today", {
    x: 0.5, y: 0.45, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.primary,
  });
  items.slice(0, 6).forEach((it, i) => {
    const y = 1.5 + i * 0.66;
    numCircle(pres, slide, 0.6, y, i + 1);
    slide.addText(it.title, {
      x: 1.25, y: y - 0.02, w: 5.6, h: 0.45, margin: 0, valign: "middle",
      fontFace: theme.fonts.heading, fontSize: 17, bold: true, color: theme.colors.text,
    });
    if (it.desc) {
      slide.addText(it.desc, {
        x: 7.0, y: y - 0.02, w: 2.5, h: 0.45, margin: 0, valign: "middle",
        fontFace: theme.fonts.body, fontSize: 10.5, color: theme.colors.textMuted,
      });
    }
  });
}

let sectionCounter = 0;
function sectionSlide(pres, slide, def) {
  sectionCounter += 1;
  slide.addShape(pres.ShapeType.rect, {
    x: 0, y: 0, w: theme.page.w, h: theme.page.h, fill: { color: theme.colors.bgLight },
  });
  numCircle(pres, slide, 0.55, 1.35, sectionCounter, { d: 0.55, fontSize: 18 });
  slide.addText(def.title || "", {
    x: 0.55, y: 2.15, w: 8.9, h: 1.5, margin: 0, valign: "top",
    fontFace: theme.fonts.heading, fontSize: 32, bold: true, color: theme.colors.primary,
  });
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 0.55, y: 3.6, w: 8.5, h: 0.5, margin: 0,
      fontFace: theme.fonts.body, fontSize: 14, color: theme.colors.textMuted,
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
        x: cx, y: cy, w: cardW, h: cardH, rectRadius: 0.08,
        fill: { color: theme.colors.surface }, line: { type: "none" },
      });
      numCircle(pres, slide, cx + 0.22, cy + 0.22, i + 1, { d: 0.34, fontSize: 11, fill: theme.colors.primary });
      slide.addText(b.header || "", {
        x: cx + 0.68, y: cy + 0.2, w: cardW - 0.85, h: 0.38, margin: 0, valign: "middle",
        fontFace: theme.fonts.heading, fontSize: 15, bold: true, color: theme.colors.primary,
      });
      slide.addText(b.text || "", {
        x: cx + 0.25, y: cy + 0.62, w: cardW - 0.5, h: cardH - 0.78, margin: 0, valign: "top",
        fontFace: theme.fonts.body, fontSize: 11.5, color: theme.colors.textMuted,
      });
    });
  } else if (def.bullets && def.bullets.length) {
    slide.addText(bullets(def.bullets), {
      x: 0.6, y: 1.6, w: 8.8, h: 3.3, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body + 1, color: theme.colors.text, paraSpaceAfter: 12,
    });
  }
  if (def.note) {
    slide.addText(def.note, {
      x: 0.6, y: 4.55, w: 8.8, h: 0.4, margin: 0, italic: true,
      fontFace: theme.fonts.body, fontSize: 11, color: theme.colors.textMuted,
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
  if (right.chart) {
    addChart(pres, slide, right.chart, { x: 5.1, y: 1.5, w: 4.3, h: 3.5 });
  } else if (right.kpis && right.kpis.length) {
    right.kpis.slice(0, 2).forEach((k, i) => {
      const y = 1.7 + i * 1.6;
      slide.addText(k.value, {
        x: 5.1, y, w: 4.3, h: 0.9, margin: 0,
        fontFace: theme.fonts.heading, fontSize: 44, bold: true, color: theme.colors.accent,
      });
      slide.addText(k.label + (k.change ? "   " + k.change : ""), {
        x: 5.1, y: y + 0.9, w: 4.3, h: 0.3, margin: 0,
        fontFace: theme.fonts.body, fontSize: 11, color: theme.colors.textMuted,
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
  const kpis = (def.kpis || []).slice(0, 3);
  const kw = kpis.length ? 9 / kpis.length : 0;
  kpis.forEach((k, i) => {
    const x = 0.5 + i * kw;
    slide.addText(k.value, {
      x, y: 1.3, w: kw, h: 1.1, margin: 0, align: "center", valign: "middle",
      fontFace: theme.fonts.heading, fontSize: theme.sizes.big, bold: true, color: theme.colors.primary,
    });
    slide.addText(k.label, {
      x, y: 2.45, w: kw, h: 0.3, margin: 0, align: "center",
      fontFace: theme.fonts.body, fontSize: 13, color: theme.colors.text,
    });
    if (k.change) {
      slide.addText(k.change, {
        x, y: 2.78, w: kw, h: 0.3, margin: 0, align: "center", bold: true,
        fontFace: theme.fonts.body, fontSize: 12, color: theme.colors.accent,
      });
    }
  });
  if (def.chart) {
    addChart(pres, slide, def.chart, { x: 1.2, y: 3.2, w: 7.6, h: 2.1 });
  }
}

function comparisonSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.45, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.primary,
  });
  const left = def.left || { title: "Option A", items: [] };
  const right = def.right || { title: "Option B", items: [] };
  const cardW = 4.15;
  [
    { side: left, x: 0.5, tint: theme.colors.surface, badge: "A" },
    { side: right, x: 5.35, tint: theme.colors.ghost, badge: "B" },
  ].forEach(({ side, x, tint, badge }) => {
    slide.addShape(pres.ShapeType.roundRect, {
      x, y: 1.4, w: cardW, h: 3.5, rectRadius: 0.08,
      fill: { color: tint }, line: { type: "none" },
      shadow: { type: "outer", angle: 90, offset: 2, opacity: 0.1, color: "111827", blur: 5 },
    });
    numCircle(pres, slide, x + 0.3, 1.68, badge, { d: 0.36, fontSize: 12 });
    slide.addText(side.title || "", {
      x: x + 0.8, y: 1.65, w: cardW - 1.0, h: 0.42, margin: 0, valign: "middle",
      fontFace: theme.fonts.heading, fontSize: 17, bold: true, color: theme.colors.primary,
    });
    slide.addText(bullets(side.items), {
      x: x + 0.35, y: 2.35, w: cardW - 0.65, h: 2.35, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: 12.5, color: theme.colors.text, paraSpaceAfter: 8,
    });
  });
  // Center VS circle
  slide.addShape(pres.ShapeType.ellipse, {
    x: 4.62, y: 2.75, w: 0.76, h: 0.76, fill: { color: theme.colors.accent },
    shadow: { type: "outer", angle: 90, offset: 2, opacity: 0.2, color: "111827", blur: 4 },
  });
  slide.addText("VS", {
    x: 4.62, y: 2.75, w: 0.76, h: 0.76, margin: 0, align: "center", valign: "middle",
    fontFace: theme.fonts.heading, fontSize: 16, bold: true, color: theme.colors.textOnDark,
  });
}

function closingSlide(pres, slide, def, content) {
  const m = content.meta || {};
  slide.addShape(pres.ShapeType.rect, {
    x: 0, y: 0, w: theme.page.w, h: theme.page.h, fill: { color: theme.colors.bgDark },
  });
  slide.addText(def.title || "Let's turn this story into numbers", {
    x: 0.7, y: 1.7, w: 8.6, h: 1.2, margin: 0, valign: "middle",
    fontFace: theme.fonts.heading, fontSize: 34, bold: true, color: theme.colors.textOnDark,
  });
  if (def.contact) {
    slide.addText(def.contact, {
      x: 0.7, y: 3.1, w: 8.6, h: 0.4, margin: 0,
      fontFace: theme.fonts.body, fontSize: 14, color: theme.colors.accent,
    });
  }
  const footer = def.footer || m.footer;
  if (footer) {
    slide.addText(footer, {
      x: 0.7, y: 4.95, w: 8.6, h: 0.3, margin: 0,
      fontFace: theme.fonts.body, fontSize: 10, color: theme.colors.textOnDarkMuted,
    });
  }
}

// ---------------------------------------------------------------------------

function createPresentation(content, options) {
  options = options || {};
  const pres = new pptxgen();
  pres.layout = "LAYOUT_16x9";
  const m = content.meta || {};
  if (m.author) pres.author = m.author;
  if (m.title) pres.title = m.title;

  const builders = {
    cover: coverSlide, agenda: agendaSlide, section: sectionSlide,
    content: contentSlide, two_column: twoColumnSlide, data: dataSlide,
    comparison: comparisonSlide, closing: closingSlide,
  };

  let num = 0;
  sectionCounter = 0;
  (content.slides || []).forEach((def) => {
    const slide = pres.addSlide();
    num += 1;
    const builder = builders[def.type] || contentSlide;
    builder(pres, slide, def, content);
    if (def.type !== "cover" && def.type !== "closing") {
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
