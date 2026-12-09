/**
 * Minimal Clean template generator (pptx-writer)
 *
 * Contract: module.exports = { createPresentation, theme, layouts }
 *   createPresentation(content, options) -> Promise<string>
 *
 * Visual language: Swiss-style minimalism — generous whitespace, charcoal 36454F, a single
 * red accent B03A2E, pure typographic hierarchy (levels expressed through size/weight,
 * not color or decoration), all Arial. No decorative graphics at all.
 */

"use strict";

const pptxgen = require("pptxgenjs");

const theme = {
  colors: {
    primary: "36454F", accent: "B03A2E",
    bgDark: "212121", bgLight: "FFFFFF",
    text: "212121", textOnDark: "FFFFFF",
    textMuted: "757575", textOnDarkMuted: "BDBDBD",
    surface: "F7F7F7", gridline: "E0E0E0",
  },
  fonts: { heading: "Arial", body: "Arial" },
  sizes: { h1: 36, h2: 24, h3: 16, body: 14, small: 11 },
  page: { w: 10, h: 5.625, margin: 0.5 },
};

const layouts = {
  cover: "White background, generous whitespace + top-left kicker + extra-large black title + red period",
  section: "Pure typography: red number + oversized title, everything else empty",
  content: "Title + bullets / minimal two-column text (blocks)",
  two_column: "Text left, chart/list right, separated by whitespace",
  data: "Big numbers in a row (black) + labels; red only for deltas",
  closing: "Black background, white text, minimal thank-you",
};

// ---------------------------------------------------------------------------

function bullets(items) {
  return (items || []).map((t, i) => ({
    text: String(t),
    options: { bullet: true, breakLine: i < items.length - 1 },
  }));
}

function addChart(pres, slide, chart, box) {
  if (!chart || !chart.labels) return false;
  const common = {
    x: box.x, y: box.y, w: box.w, h: box.h,
    chartColors: [theme.colors.primary],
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
      lineDataSymbol: "circle", lineDataSymbolSize: 5, lineSize: 2,
    }));
  } else if (chart.type === "doughnut") {
    slide.addChart(pres.ChartType.doughnut, series, Object.assign(common, {
      holeSize: 60, showValue: false, showPercent: true,
      dataLabelColor: theme.colors.textOnDark, showLegend: true, legendPos: "b",
      legendColor: theme.colors.textMuted, legendFontSize: 10,
      chartColors: [theme.colors.primary, "9E9E9E", "BDBDBD", "E0E0E0"],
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
  const kicker = [m.date, m.author].filter(Boolean).join(" · ").toUpperCase();
  if (kicker) {
    slide.addText(kicker, {
      x: 0.7, y: 0.7, w: 8.6, h: 0.3, margin: 0,
      fontFace: theme.fonts.body, fontSize: 10.5, color: theme.colors.textMuted, charSpacing: 2,
    });
  }
  slide.addText([
    { text: def.title || m.title || "Presentation", options: { color: theme.colors.text } },
    { text: ".", options: { color: theme.colors.accent } },
  ], {
    x: 0.7, y: 1.8, w: 8.6, h: 1.6, margin: 0, valign: "middle",
    fontFace: theme.fonts.heading, fontSize: 44, bold: true,
  });
  if (def.subtitle || m.subtitle) {
    slide.addText(def.subtitle || m.subtitle, {
      x: 0.7, y: 3.55, w: 7.5, h: 0.45, margin: 0,
      fontFace: theme.fonts.body, fontSize: 15, color: theme.colors.textMuted,
    });
  }
  if (def.footer || m.footer) {
    slide.addText(def.footer || m.footer, {
      x: 0.7, y: 5.0, w: 8.6, h: 0.3, margin: 0,
      fontFace: theme.fonts.body, fontSize: 9.5, color: theme.colors.textMuted,
    });
  }
}

let sectionCounter = 0;
function sectionSlide(pres, slide, def) {
  sectionCounter += 1;
  slide.addText(String(sectionCounter).padStart(2, "0"), {
    x: 0.7, y: 1.5, w: 2, h: 0.7, margin: 0,
    fontFace: theme.fonts.heading, fontSize: 28, bold: true, color: theme.colors.accent,
  });
  slide.addText(def.title || "", {
    x: 0.7, y: 2.35, w: 8.6, h: 1.0, margin: 0, valign: "top",
    fontFace: theme.fonts.heading, fontSize: 32, bold: true, color: theme.colors.text,
  });
  if (def.subtitle) {
    slide.addText(def.subtitle, {
      x: 0.7, y: 3.4, w: 7.5, h: 0.45, margin: 0,
      fontFace: theme.fonts.body, fontSize: 13, color: theme.colors.textMuted,
    });
  }
}

function contentSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.5, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.text,
  });
  if (def.blocks && def.blocks.length) {
    const n = def.blocks.length;
    const cols = n >= 4 ? 2 : n;
    const bw = (9 - (cols - 1) * 0.5) / cols; // wider spacing for the minimal look
    const rows = Math.ceil(n / cols);
    const bh = Math.min(1.5, (3.3 - (rows - 1) * 0.4) / rows);
    def.blocks.forEach((b, i) => {
      const bx = 0.5 + (i % cols) * (bw + 0.5);
      const by = 1.55 + Math.floor(i / cols) * (bh + 0.4);
      slide.addText(b.header || "", {
        x: bx, y: by, w: bw, h: 0.35, margin: 0,
        fontFace: theme.fonts.heading, fontSize: theme.sizes.h3, bold: true, color: theme.colors.text,
      });
      slide.addText(b.text || "", {
        x: bx, y: by + 0.4, w: bw, h: bh - 0.45, margin: 0, valign: "top",
        fontFace: theme.fonts.body, fontSize: 12, color: theme.colors.textMuted, lineSpacingMultiple: 1.2,
      });
    });
  } else if (def.bullets && def.bullets.length) {
    slide.addText(bullets(def.bullets), {
      x: 0.6, y: 1.65, w: 8.8, h: 3.2, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body + 1, color: theme.colors.text, paraSpaceAfter: 12,
    });
  }
  if (def.note) {
    slide.addText(def.note, {
      x: 0.6, y: 4.65, w: 8.8, h: 0.35, margin: 0, italic: true,
      fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.textMuted,
    });
  }
}

function twoColumnSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.5, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.text,
  });
  const left = def.left || {};
  const right = def.right || {};
  if (left.bullets && left.bullets.length) {
    slide.addText(bullets(left.bullets), {
      x: 0.6, y: 1.65, w: 4.0, h: 3.2, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.text, paraSpaceAfter: 10,
    });
  } else if (left.text) {
    slide.addText(left.text, {
      x: 0.6, y: 1.65, w: 4.0, h: 3.2, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.text, lineSpacingMultiple: 1.3,
    });
  }
  if (right.chart) {
    addChart(pres, slide, right.chart, { x: 5.2, y: 1.5, w: 4.2, h: 3.5 });
  } else if (right.kpis && right.kpis.length) {
    right.kpis.slice(0, 3).forEach((k, i) => {
      const y = 1.6 + i * 1.15;
      slide.addText(k.value, {
        x: 5.2, y, w: 4.2, h: 0.6, margin: 0,
        fontFace: theme.fonts.heading, fontSize: 32, bold: true, color: theme.colors.text,
      });
      slide.addText(k.label + (k.change ? "   " + k.change : ""), {
        x: 5.2, y: y + 0.62, w: 4.2, h: 0.3, margin: 0,
        fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: k.change ? theme.colors.accent : theme.colors.textMuted,
      });
    });
  } else if (right.bullets && right.bullets.length) {
    slide.addText(bullets(right.bullets), {
      x: 5.2, y: 1.65, w: 4.0, h: 3.2, margin: 0, valign: "top",
      fontFace: theme.fonts.body, fontSize: theme.sizes.body, color: theme.colors.text, paraSpaceAfter: 10,
    });
  }
}

function dataSlide(pres, slide, def) {
  slide.addText(def.title || "", {
    x: 0.5, y: 0.5, w: 9, h: 0.6, margin: 0,
    fontFace: theme.fonts.heading, fontSize: theme.sizes.h2, bold: true, color: theme.colors.text,
  });
  const kpis = (def.kpis || []).slice(0, 4);
  const kw = kpis.length ? 9 / kpis.length : 0;
  kpis.forEach((k, i) => {
    const x = 0.5 + i * kw;
    slide.addText(k.value, {
      x, y: 1.4, w: kw - 0.3, h: 0.85, margin: 0,
      fontFace: theme.fonts.heading, fontSize: 38, bold: true, color: theme.colors.text,
    });
    slide.addText(k.label, {
      x, y: 2.3, w: kw - 0.3, h: 0.3, margin: 0,
      fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.textMuted,
    });
    if (k.change) {
      slide.addText(k.change, {
        x, y: 2.6, w: kw - 0.3, h: 0.3, margin: 0, bold: true,
        fontFace: theme.fonts.body, fontSize: theme.sizes.small, color: theme.colors.accent,
      });
    }
  });
  if (def.chart) {
    addChart(pres, slide, def.chart, { x: 1.2, y: 3.1, w: 7.6, h: 2.2 });
  }
}

function closingSlide(pres, slide, def, content) {
  const m = content.meta || {};
  slide.addShape(pres.ShapeType.rect, {
    x: 0, y: 0, w: theme.page.w, h: theme.page.h, fill: { color: theme.colors.bgDark },
  });
  slide.addText([
    { text: def.title || "Thank You", options: { color: theme.colors.textOnDark } },
    { text: ".", options: { color: theme.colors.accent } },
  ], {
    x: 0.7, y: 2.1, w: 8.6, h: 1.0, margin: 0, valign: "middle",
    fontFace: theme.fonts.heading, fontSize: 40, bold: true,
  });
  if (def.contact) {
    slide.addText(def.contact, {
      x: 0.7, y: 3.3, w: 8.6, h: 0.4, margin: 0,
      fontFace: theme.fonts.body, fontSize: 13, color: theme.colors.textOnDarkMuted,
    });
  }
  const footer = def.footer || m.footer;
  if (footer) {
    slide.addText(footer, {
      x: 0.7, y: 5.0, w: 8.6, h: 0.3, margin: 0,
      fontFace: theme.fonts.body, fontSize: 9.5, color: theme.colors.textOnDarkMuted,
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
    cover: coverSlide, section: sectionSlide, content: contentSlide,
    two_column: twoColumnSlide, data: dataSlide, closing: closingSlide,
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
