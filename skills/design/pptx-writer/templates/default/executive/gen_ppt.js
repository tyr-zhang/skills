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
  closing: "Full-bleed deep navy background + serif thank-you + contact info",
};

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

function shadow() {
  return { type: "outer", angle: 90, offset: 2, opacity: 0.12, color: "1F2937", blur: 6 };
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
    right.kpis.slice(0, 3).forEach((k, i) => {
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
  const kpis = (def.kpis || []).slice(0, 4);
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
  const steps = (def.steps || []).slice(0, 5);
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
// Main entry
// ---------------------------------------------------------------------------

function createPresentation(content, options) {
  options = options || {};
  const pres = new pptxgen();
  pres.layout = "LAYOUT_16x9";
  const m = content.meta || {};
  if (m.author) pres.author = m.author;
  if (m.title) pres.title = m.title;
  pres.subject = m.subtitle || "";

  const builders = {
    cover: coverSlide, agenda: agendaSlide, section: sectionSlide,
    content: contentSlide, two_column: twoColumnSlide, data: dataSlide,
    timeline: timelineSlide, closing: closingSlide,
  };

  let num = 0;
  sectionCounter = 0;
  (content.slides || []).forEach((def) => {
    const slide = pres.addSlide();
    num += 1;
    const builder = builders[def.type] || contentSlide; // unknown slide types fall back to content
    builder(pres, slide, def, content);
    if (def.type !== "cover" && def.type !== "closing") {
      footerBar(slide, m.footer, false);
      pageNum(slide, num);
    }
  });

  const out = options.output || "output.pptx";
  return pres.writeFile({ fileName: out }).then(() => out);
}

module.exports = { createPresentation, theme, layouts };
