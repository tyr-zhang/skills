"use strict";
/**
 * html_engine.js — content.json + template meta.json → self-contained HTML deck
 *
 * Shared layout engine for html-pptx-writer. Consumes the SAME content.json
 * schema and template meta.json files as pptx-writer, including the extended
 * ones: all 18 slide types (cover/agenda/section/content/two_column/three_column/
 * data/kpi/timeline/team/comparison/chart/quote/image_text/full_image/diagram/
 * poster/closing) and the 8 rich content
 * block sub-types (paragraph/bullets/callout/card_grid/color_grid/icon_grid/kpi/
 * step_flow) so deck structure stays consistent with pptx-writer's output.
 *
 * OUTPUT IS THE ARTIFACT: a single self-contained deck.html (pure Node stdlib,
 * no npm/browser dependencies) with navigation, progress UI and print-to-PDF.
 * Charts render natively as HTML/SVG (multi-series aware).
 *
 * Theme rule: colors/fonts NEVER come from content or hand-written code —
 * everything derives from meta.json (canonical 10-token schemes AND the
 * extended accent_x/card_x schemes). A template may add templates/<id>/theme.css.
 */

const fs = require("fs");
const path = require("path");

const CANVAS_W = 1280;
const CANVAS_H = 720;
const M = 64;
const W = CANVAS_W - 2 * M;

const LAYOUT_WIDTH_IN = { LAYOUT_16x9: 10, LAYOUT_WIDE: 13.333 };

function layoutWidthIn(meta) {
  return LAYOUT_WIDTH_IN[meta.layout] || 10;
}

function pt2px(meta, pt) {
  return Math.round(((pt * CANVAS_W) / layoutWidthIn(meta) / 72) * 10) / 10;
}

function hexLum(hex) {
  const h = String(hex || "").replace("#", "");
  if (h.length < 6) return 0.5;
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const f = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function isDark(hex) {
  return hexLum(hex) < 0.42;
}

/** Normalize a color string to bare 6-digit uppercase hex, or null. */
function hexnorm(v) {
  if (v == null) return null;
  const s = String(v).trim().replace(/^#/, "").toUpperCase();
  return /^[0-9A-F]{6}$/.test(s) ? s : null;
}

/** Linear blend of two hex colors, t = share of b. */
function blend(hexA, hexB, t) {
  const p = (h) => {
    const s = String(h || "").replace("#", "");
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  };
  const a = p(hexA), b = p(hexB);
  const h = (n) => Math.round(n).toString(16).padStart(2, "0").toUpperCase();
  return h(a[0] + (b[0] - a[0]) * t) + h(a[1] + (b[1] - a[1]) * t) + h(a[2] + (b[2] - a[2]) * t);
}

function hexRgba(hex, a) {
  const s = String(hex || "").replace("#", "");
  const r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readAssetDataUri(tplDir, rel) {
  if (!rel) return null;
  const p = path.join(tplDir, rel);
  if (!fs.existsSync(p)) return null;
  const ext = path.extname(p).slice(1).toLowerCase() || "png";
  return `data:image/${ext};base64,${fs.readFileSync(p).toString("base64")}`;
}

const IMAGE_MIME = { png: "png", jpg: "jpeg", jpeg: "jpeg", gif: "gif", webp: "webp", svg: "svg+xml", bmp: "bmp" };

/**
 * Resolve a content image src to an inline data URI. Accepted forms, in order:
 *   (a) "data:image/...;base64,..." — passed through (normalized)
 *   (b) absolute filesystem path
 *   (c) path relative to the content JSON's directory (fall back to cwd)
 * Returns null (with a console warning) when the image cannot be read —
 * callers render a muted placeholder box instead of failing the deck.
 */
function resolveImageAsset(src, ctx) {
  if (!src) return null;
  const s = String(src).trim();
  const m = s.match(/^data:image\/([a-z0-9.+-]+);base64,(.*)$/i);
  if (m) return `data:image/${m[1].toLowerCase()};base64,${m[2]}`;
  const dirs = [];
  if (ctx && ctx.contentDir) dirs.push(ctx.contentDir);
  dirs.push(process.cwd());
  for (const dir of dirs) {
    const p = path.resolve(dir, s);
    if (fs.existsSync(p)) {
      const ext = path.extname(p).slice(1).toLowerCase() || "png";
      return `data:image/${IMAGE_MIME[ext] || ext};base64,${fs.readFileSync(p).toString("base64")}`;
    }
  }
  console.warn(`html_engine: image not found: ${src}`);
  return null;
}

/** Content-image <img> element. Omitted entirely when the data URI is null. */
function imgEl(x, y, w, h, dataUri, fit, extraClass) {
  if (!dataUri) return "";
  const cls = extraClass ? ` class="${extraClass}"` : "";
  return `<img src="${dataUri}"${cls} data-el="img" data-fit="${fit || "cover"}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">`;
}

/** Map a content "scheme" name (cyan/purple/navy/...) to a TEXT-SAFE accent color. */
function schemeResolver(th, meta) {
  const T = meta.color_scheme || {};
  const map = {
    cyan: T.accent_cyan || T.accent_blue || th.c.accent,
    blue: T.accent_blue || T.accent_cyan || th.c.accent,
    navy: T.primary_deep || th.c.primary,
    purple: T.accent_purple || th.c.secondary,
    green: T.accent_green || th.c.accent,
    yellow: T.accent_yellow || T.accent_yellow_decor || th.c.secondary,
    red: T.accent_red || th.c.secondary,
    orange: T.accent_orange || T.accent_yellow || th.c.accent,
    gray: T.accent_gray || T.text_muted || th.c.muted,
  };
  return (name) => map[String(name || "").toLowerCase()] || th.c.accent;
}

/** Pale card fills for scheme names — never used as text colors. */
function cardFillResolver(meta) {
  const T = meta.color_scheme || {};
  const map = {
    cyan: T.card_blue || T.card_cream, blue: T.card_blue || T.card_cream,
    navy: T.card_blue || T.card_cream, purple: T.card_purple || T.card_cream,
    green: T.card_green || T.card_cream, yellow: T.card_yellow || T.card_cream,
    red: T.card_red || T.card_cream, orange: T.card_orange || T.card_yellow || T.card_cream,
    gray: T.card_cream, cream: T.card_cream, slate: T.card_blue || T.card_cream,
  };
  return (name) => map[String(name || "").toLowerCase()] || null;
}

/** Derive the full theme from meta.json (canonical + extended schemes). */
function buildTheme(meta) {
  const T = meta.color_scheme || {};
  const TY = meta.typography || {};
  const bgLight = T.background_light || "FFFFFF";
  const primary = T.primary || "1F2937";
  const ba = meta.brand_assets || {};
  // brand-driven accent: explicit token → brand wordmark color → accent_blue → secondary
  const accent = T.accent || (ba.logo_color && hexnorm(ba.logo_color)) || T.accent_blue || T.secondary || primary;
  const c = {
    primary,
    primaryDeep: T.primary_deep || primary,
    secondary: T.secondary || primary,
    accent,
    bgDark: T.background_dark || primary,
    bgLight,
    text: T.text_primary || "1F2937",
    textDark: T.text_on_dark || "FFFFFF",
    muted: T.text_muted || T.text_secondary || "6B7280",
    mutedDark: T.text_on_dark_muted || T.text_on_dark || "E5E7EB",
    // palette-contained defaults: prefer explicit tokens, derive blends otherwise
    surface: T.surface || T.card_cream || blend(bgLight, primary, 0.06),
    ghost: T.ghost || T.background_grid || T.divider || blend(bgLight, primary, 0.12),
    line: T.line || T.ghost || T.divider || blend(bgLight, primary, 0.18),
  };
  const accents = [T.accent_blue, T.accent_green, T.accent_purple, T.accent_red, T.accent_yellow].filter(Boolean);
  const h1 = pt2px(meta, TY.size_h1 || 36);
  const h2 = pt2px(meta, TY.size_h2 || 24);
  const body = pt2px(meta, TY.size_body || 14);
  const fHead = `${TY.heading || "Arial"}, "Helvetica Neue", Arial, sans-serif`;
  const fBody = `${TY.body || "Arial"}, "Helvetica Neue", Arial, sans-serif`;
  const th = { c, accents: accents.length ? accents : [c.primary, c.secondary, c.accent], h1, h2, body, fHead, fBody, darkCover: isDark(c.bgDark), meta };
  th.scheme = schemeResolver(th, meta);
  th.cardScheme = cardFillResolver(meta);
  return th;
}

function baseCss(th) {
  const c = th.c;
  return `
* { margin: 0; padding: 0; box-sizing: border-box; }
.slide {
  position: relative; width: ${CANVAS_W}px; height: ${CANVAS_H}px; overflow: hidden;
  background: #${c.bgLight}; color: #${c.text};
  font-family: ${th.fBody}; font-size: ${th.body}px; line-height: 1.45;
}
.slide.dark { background: #${c.bgDark}; color: #${c.textDark}; }
.slide [data-el] { position: absolute; }
.t-head { font-family: ${th.fHead}; }
--COLORVARS--

/* shared text roles */
.t-title { font-family: ${th.fHead}; font-size: var(--s-h2); font-weight: 700; line-height: 1.15; }
.slide.dark .t-title { color: #${c.textDark}; }
.t-kicker { font-size: 14px; font-weight: 600; letter-spacing: 2.5px; text-transform: uppercase; color: #${c.muted}; }
.slide.dark .t-kicker { color: #${c.mutedDark}; }
.t-rule { background: #${c.accent}; }
.t-muted { color: #${c.muted}; }
.slide.dark .t-muted { color: #${c.mutedDark}; }
.t-note { font-size: 13px; font-style: italic; color: #${c.muted}; }
.slide.dark .t-note { color: #${c.mutedDark}; }
.t-brand { font-family: ${th.fHead}; font-weight: 700; font-size: 18px; letter-spacing: 1px; }
.t-pagefoot { font-size: 12px; color: #${c.muted}; }
.slide.dark .t-pagefoot { color: #${c.mutedDark}; }

/* cards — heads/text/kpi parts are FLAT SIBLINGS of the card shape (every element is
   absolutely positioned by page coordinates), so a descendant selector never matches;
   style them by their own class. These classes are only emitted inside cards. */
.t-card { background: #${c.surface}; border-radius: 12px; padding: 22px 24px; }
.slide.dark .t-card { background: rgba(255,255,255,0.05); }
.t-card-head { font-family: ${th.fHead}; font-size: 17px; font-weight: 700; }
.t-card-text { font-size: ${Math.max(th.body - 1, 12)}px; line-height: 1.5; }

/* bullets */
.t-bullet-dot { border-radius: 50%; background: #${c.accent}; }
.t-bullet-text { font-size: ${th.body + 1}px; line-height: 1.45; }

/* kpi */
.t-kpi { background: #${c.surface}; border-radius: 12px; padding: 20px 22px; }
.slide.dark .t-kpi { background: rgba(255,255,255,0.06); }
.k-label { font-size: 14px; color: #${c.muted}; }
.slide.dark .k-label { color: #${c.mutedDark}; }
.k-value { font-family: ${th.fHead}; font-size: ${th.h2 * 1.3}px; font-weight: 700; line-height: 1.05; }
.k-change { font-size: 13px; font-weight: 600; }

/* timeline */
.tl-line { background: #${c.ghost}; }
.tl-node { border-radius: 50%; background: #${c.accent}; color: #FFFFFF; font-weight: 700; text-align: center; }
.tl-date { font-size: 13px; font-weight: 600; color: #${c.muted}; text-align: center; }
.tl-title { font-family: ${th.fHead}; font-size: 16px; font-weight: 700; text-align: center; line-height: 1.25; }
.tl-desc { font-size: 13px; color: #${c.muted}; text-align: center; line-height: 1.4; }

/* agenda */
.ag-num { border-radius: 50%; background: #${c.ghost}; color: #${c.accent}; font-family: ${th.fHead}; font-weight: 700; text-align: center; }
.slide.dark .ag-num { background: rgba(255,255,255,0.08); }
.ag-item { font-size: ${th.h2 * 0.85}px; font-weight: 600; }
.ag-desc { font-size: ${th.body}px; color: #${c.muted}; }

/* cover / section / closing */
.t-cover-title { font-family: ${th.fHead}; font-weight: 700; font-size: ${th.h1 * 1.12}px; line-height: 1.14; }
.slide.dark .t-cover-title { color: #${c.textDark}; }
.t-cover-sub { font-size: ${th.h2 * 0.8}px; color: #${c.mutedDark}; }
.slide:not(.dark) .t-cover-sub { color: #${c.muted}; }
/* ghost numerals follow the PAGE's own darkness (section class), not the theme flag:
   a light cover image can flip sections to light while bgDark stays dark. */
.slide.dark .t-ghost-num { font-family: ${th.fHead}; font-weight: 700; color: rgba(255,255,255,0.10); }
.slide:not(.dark) .t-ghost-num { font-family: ${th.fHead}; font-weight: 700; color: ${hexRgba(th.c.primary, 0.28)}; }
.t-foot { font-size: 13px; color: #${c.muted}; }
.slide.dark .t-foot { color: #${c.mutedDark}; }

/* content images (image_text / full_image) */
.slide img[data-el] { object-fit: cover; object-position: center; }
.slide img[data-el][data-fit="contain"] { object-fit: contain; }
.t-photo { border-radius: 12px; }
.t-scrim { background: linear-gradient(to top, rgba(0,0,0,0.66) 0%, rgba(0,0,0,0.30) 42%, rgba(0,0,0,0) 78%); }
.t-imgcap { font-size: 13px; color: rgba(255,255,255,0.85); }

/* diagram */
.dg-layer { position: absolute; pointer-events: none; }
.dg-node { display: flex; align-items: center; justify-content: center; text-align: center; padding: 4px 10px;
  border-radius: 8px; background: #${c.surface}; border: 1.5px solid #${c.primary}; font-weight: 600; line-height: 1.3; }
.slide.dark .dg-node { background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.30); }
.dg-external { background: transparent; border: 1.5px dashed #${c.muted}; color: #${c.muted}; }
.slide.dark .dg-external { border-color: rgba(255,255,255,0.25); }
.dg-bare { background: transparent; border: none; }
.dg-elabel { font-size: 12px; fill: #${c.muted}; font-family: ${th.fBody}; font-style: italic; }
.slide.dark .dg-elabel { fill: #${c.mutedDark}; }

/* callout banner */
.t-callout { border-radius: 10px; display: flex; align-items: center; padding: 0 24px; }

/* color_grid swatch */
.cg-card { background: #${c.surface}; border-radius: 10px; overflow: hidden; }
.slide.dark .cg-card { background: rgba(255,255,255,0.05); }
.cg-chip { width: 100%; }
.cg-label { font-size: 13px; font-weight: 600; padding: 8px 12px 2px; }
.cg-rgb { font-size: 11px; color: #${c.muted}; padding: 0 12px 8px; font-family: monospace; }

/* icon_grid card */
.ig-card { border-radius: 12px; overflow: hidden; }
.ig-bar { height: 4px; }
.ig-icon { font-size: 26px; padding: 16px 16px 0; }
.ig-label { font-size: 15px; font-weight: 700; padding: 6px 16px 0; }
.ig-desc { font-size: 12.5px; color: #${c.muted}; padding: 4px 16px 12px; line-height: 1.4; }

/* step_flow */
.sf-node { color: #FFFFFF; font-weight: 700; text-align: center; font-family: ${th.fHead}; }
.sf-title { font-size: 15px; font-weight: 700; }
.sf-desc { font-size: 12.5px; color: #${c.muted}; line-height: 1.4; }

/* quote */
.qt-mark { font-family: ${th.fHead}; font-weight: 700; color: #${c.accent}; }
.qt-text { font-family: ${th.fHead}; font-weight: 600; line-height: 1.5; }
.qt-author { font-size: ${th.body + 2}px; color: #${c.muted}; }

/* team */
.tm-avatar { border-radius: 50%; color: #FFFFFF; font-family: ${th.fHead}; font-weight: 700; text-align: center; }
.tm-name { font-family: ${th.fHead}; font-size: 17px; font-weight: 700; }
.tm-role { font-size: 13.5px; font-weight: 600; color: #${c.accent}; }
.tm-desc { font-size: 12.5px; color: #${c.muted}; line-height: 1.4; }

/* conclusion strip */
.t-conclusion { border-radius: 10px; padding: 14px 22px; font-size: ${th.body}px; font-weight: 600; }

/* ---------- charts (native HTML/SVG) ---------- */
.chart svg { display: block; }

.chart-bar { display: flex; flex-direction: column; }
.cb-plot { flex: 1; display: flex; align-items: flex-end; gap: 4%; padding: 8px 2% 0; }
.cb-group { flex: 1; display: flex; align-items: flex-end; justify-content: center; gap: 8%; height: 100%; }
.cb-col { display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; flex: 1; max-width: 46px; }
.cb-val { font-size: 12px; font-weight: 600; color: #${c.muted}; margin-bottom: 4px; }
.cb-bar { width: 100%; border-radius: 4px 4px 0 0; }
.cb-labels { display: flex; gap: 4%; padding: 0 2%; margin-top: 8px; }
.cb-labels span { flex: 1; text-align: center; font-size: 12.5px; color: #${c.muted}; white-space: nowrap; }
.chart-legend { display: flex; gap: 16px; flex-wrap: wrap; padding: 0 2%; }
.chart-legend .lg-row { display: flex; align-items: center; gap: 7px; font-size: 12.5px; color: #${c.muted}; }
.chart-legend .lg-swatch { width: 12px; height: 12px; border-radius: 3px; }

.chart-line line, .chart-line polyline, .chart-line circle { vector-effect: non-scaling-stroke; }
.cl-grid { stroke: #${c.ghost}; stroke-width: 1; }
.cl-axis { stroke: #${c.ghost}; stroke-width: 1.5; }
.cl-val { font-size: 12px; fill: #${c.muted}; }
.cl-label { font-size: 12.5px; fill: #${c.muted}; text-anchor: middle; font-family: ${th.fBody}; }

.chart-doughnut { display: flex; align-items: center; gap: 26px; }
.dn-legend { display: flex; flex-direction: column; gap: 10px; }
.dn-legend .dn-row { display: flex; align-items: center; gap: 9px; font-size: 14px; }
.dn-legend .dn-swatch { width: 14px; height: 14px; border-radius: 4px; flex: none; }
.dn-legend .dn-pct { color: #${c.muted}; font-size: 13px; }
`;
}

function colorVars(th) {
  const order = ["primary", "primaryDeep", "secondary", "accent", "bgDark", "bgLight", "text", "textDark", "muted", "mutedDark", "surface", "ghost", "line"];
  // MUST be wrapped in a rule: bare declarations at stylesheet top level get
  // swallowed by the CSS parser together with the NEXT rule's selector (the
  // declarations merge into one invalid qualified rule up to the first "{"),
  // silently dropping both the variables and the rule that follows.
  return ":root{" + order.map((n) => `--c-${n}: #${th.c[n]};`).join("") + "}";
}

// Page capacity guard. A list longer than the page can hold is cut here — say so,
// because a silent cut drops the author's content with no signal at all.
function cap(list, n, what, ctx) {
  const arr = list || [];
  if (arr.length > n) {
    const page = ctx && ctx.idx ? `slide ${ctx.idx} — ` : "";
    console.warn(`page capacity: ${page}${what} has ${arr.length} items but this page holds ${n}; the extra ${arr.length - n} are not rendered. Split the page or choose another page type.`);
  }
  return arr.slice(0, n);
}

/* ---------- element helpers ---------- */

function textEl(x, y, w, h, cls, content, extraStyle, dataValign) {
  const st = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;${extraStyle || ""}`;
  const dv = dataValign ? ` data-valign="${dataValign}"` : "";
  return `<div class="${cls}" data-el="text"${dv} style="${st}">${content}</div>`;
}

function shapeEl(x, y, w, h, cls, extraStyle, shapeType) {
  const st = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;${extraStyle || ""}`;
  const st2 = shapeType ? ` data-shape="${shapeType}"` : "";
  return `<div class="${cls}" data-el="shape"${st2} style="${st}"></div>`;
}

function bulletsHtml(items, x, y, w, rowH) {
  let out = "";
  let cy = y;
  (items || []).forEach((it) => {
    out += shapeEl(x, cy + 8, 10, 10, "t-bullet-dot");
    out += textEl(x + 22, cy, w - 22, rowH - 8, "t-bullet-text", esc(it));
    cy += rowH;
  });
  return out;
}

/* ---------- diagram + poster (declarative topology → deterministic solver) ---------- */

/** Normalize + degrade a diagram/poster definition. Never throws; warns once per defect. */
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
        labelPos = { x: (xa + xb) / 2, y: Math.min(underY + 0.02 * box.h, box.y + box.h - 4), anchor: "middle" };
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
    nodes.forEach((n) => { if (!level.has(n.id)) { level.set(n.id, maxLevel + 1); maxLevel = Math.max(maxLevel, maxLevel + 1); } });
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
  // decision branch exit order: upper target exits via top vertex, lower via bottom vertex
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
      // decision branch: exit via top (k=0) or bottom (k=1) vertex, then horizontal into the target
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
      labelPos = { x: (xa + xb) / 2, y: Math.min(lowY + 0.02 * box.h, box.y + box.h - 4), anchor: "middle" };
    }
    out.edges.push({ from: e.from, to: e.to, label: e.label, style: e.style, segs, labelPos });
  });
  return out;
}

let dgSeq = 0; // unique marker ids: all slides share one DOM

/** SVG layer: edges (marker arrowhead on the path end), store cylinders, decision diamonds, edge labels. */
function diagramSvg(vw, vh, geom, th) {
  const id = `dgA${++dgSeq}`;
  let svg = `<svg width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}">`;
  svg += `<defs><marker id="${id}" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto"><polygon points="0 0, 9 3.5, 0 7" fill="#${th.c.muted}"/></marker></defs>`;
  const storeFill = `#${blend(th.c.bgLight, th.c.accent, 0.10)}`;
  const decisionFill = `#${blend(th.c.bgLight, th.c.secondary, 0.12)}`;
  Object.values(geom.nodes).forEach((nd) => {
    if (nd.kind === "store") {
      const ry = Math.min(nd.h * 0.18, 10);
      svg += `<path d="M ${nd.x} ${nd.y + ry} L ${nd.x} ${nd.y + nd.h - ry} A ${nd.w / 2} ${ry} 0 0 0 ${nd.x + nd.w} ${nd.y + nd.h - ry} L ${nd.x + nd.w} ${nd.y + ry}" fill="${storeFill}" stroke="#${th.c.accent}" stroke-width="1.5"/>`;
      svg += `<ellipse cx="${nd.x + nd.w / 2}" cy="${nd.y + ry}" rx="${nd.w / 2}" ry="${ry}" fill="${storeFill}" stroke="#${th.c.accent}" stroke-width="1.5"/>`;
    } else if (nd.kind === "decision") {
      const cx = nd.x + nd.w / 2, cy = nd.y + nd.h / 2;
      svg += `<polygon points="${cx},${nd.y} ${nd.x + nd.w},${cy} ${cx},${nd.y + nd.h} ${nd.x},${cy}" fill="${decisionFill}" stroke="#${th.c.secondary}" stroke-width="1.5"/>`;
    }
  });
  geom.edges.forEach((e) => {
    const d = e.segs.map((s, i) => `${i === 0 ? "M" : "L"} ${s[0]} ${s[1]} L ${s[2]} ${s[3]}`).join(" ");
    const dash = e.style === "dashed" ? ' stroke-dasharray="6 4"' : "";
    svg += `<path d="${d}" fill="none" stroke="#${th.c.muted}" stroke-width="1.5"${dash} marker-end="url(#${id})"/>`;
  });
  geom.edges.forEach((e) => {
    if (e.label) svg += `<text class="dg-elabel" x="${e.labelPos.x}" y="${e.labelPos.y}" text-anchor="${e.labelPos.anchor}">${esc(e.label)}</text>`;
  });
  svg += "</svg>";
  return svg;
}

function renderDiagram(s, ctx) {
  const { th } = ctx;
  let inner = kickerEl(ctx, s) + textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  const notes = [s.title || ""];
  const g = normalizeDiagram(s);
  const box = { x: M, y: M + 96, w: W, h: CANVAS_H - (M + 96) - 56 - (s.source ? 26 : 0) };
  const geom = g.layout === "layers" ? solveLayers(box, g.nodes, g.edges)
    : g.layout === "flow" ? solveFlow(box, g.nodes, g.edges)
    : solvePipeline(box, g.nodes, g.edges);
  if (g.layout === "layers") {
    geom.lanes.forEach((ln, i) => {
      inner += shapeEl(ln.x, ln.y, ln.w, ln.h, "", `background:#${blend(th.c.bgLight, th.c.primary, 0.06 + i * 0.06)};border-radius:10px;`);
    });
  }
  inner += `<div class="dg-layer" data-el="diagram" style="left:0;top:0;width:${CANVAS_W}px;height:${CANVAS_H}px;pointer-events:none;">${diagramSvg(CANVAS_W, CANVAS_H, geom, th)}</div>`;
  Object.values(geom.nodes).forEach((nd) => {
    const cls = nd.kind === "external" ? "dg-node dg-external"
      : (nd.kind === "store" || nd.kind === "decision") ? "dg-node dg-bare"
      : "dg-node";
    inner += `<div class="${cls}" data-el="text" data-node-id="${esc(nd.id)}" style="left:${nd.x}px;top:${nd.y}px;width:${nd.w}px;height:${nd.h}px;">${esc(nd.label)}</div>`;
    notes.push(nd.label);
  });
  geom.edges.forEach((e) => { if (e.label) notes.push(e.label); });
  if (s.source) inner += textEl(M, CANVAS_H - M - 26, W, 22, "t-note", esc("Source: " + s.source));
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function posterBlock(b, box, ctx) {
  const { th } = ctx;
  const warnBudget = (what) => console.warn(`poster: ${what} exceeds its region budget, trimming`);
  let inner = "";
  if (!b || !b.type) return inner;
  if (b.type === "kpi") {
    let items = b.items || [];
    if (items.length > 4) { warnBudget("kpi items"); items = items.slice(0, 4); }
    const n = Math.max(items.length, 1);
    const cw = (box.w - (n - 1) * 16) / n;
    items.forEach((it, i) => {
      const x = i * (cw + 16);
      inner += shapeEl(x, 0, cw, box.h, "t-kpi");
      inner += textEl(x + 20, box.h * 0.08, cw - 40, box.h * 0.5, "k-value", esc(it[0]));
      inner += textEl(x + 20, box.h * 0.58, cw - 40, box.h * 0.3, "k-label", esc(it[1] || ""));
    });
  } else if (b.type === "bullets") {
    let items = b.items || [];
    if (items.length > 6) { warnBudget("bullet items"); items = items.slice(0, 6); }
    const rowH = Math.min(48, Math.max(30, (box.h - 12) / Math.max(items.length, 1)));
    inner += bulletsHtml(items, 0, 6, box.w, rowH);
  } else if (b.type === "text") {
    let text = String(b.text || "");
    if (text.length > 240) { warnBudget("text"); text = text.slice(0, 240); }
    inner += textEl(0, 0, box.w, box.h, "", esc(text), "line-height:1.45;");
  } else if (b.type === "callout") {
    const col = th.scheme(b.scheme);
    inner += shapeEl(0, 0, box.w, box.h, "t-callout", `background:${hexRgba(col, 0.14)};border-left:5px solid #${col};`);
    let text = String(b.text || "");
    if (text.length > 240) { warnBudget("callout text"); text = text.slice(0, 240); }
    inner += textEl(24, 0, box.w - 48, box.h, "", esc(text), `line-height:${box.h}px;color:#${col};font-weight:600;`);
  } else if (b.type === "pipeline") {
    const g = normalizeDiagram(b, "pipeline");
    if (g.nodes.length > 4) { warnBudget("pipeline nodes"); g.nodes = g.nodes.slice(0, 4); }
    const geom = solvePipeline({ x: 0, y: 0, w: box.w, h: box.h }, g.nodes, g.edges);
    inner += `<div class="dg-layer" data-el="diagram" style="left:0;top:0;width:${box.w}px;height:${box.h}px;pointer-events:none;">${diagramSvg(box.w, box.h, geom, th)}</div>`;
    Object.values(geom.nodes).forEach((nd) => {
      const cls = nd.kind === "external" ? "dg-node dg-external"
      : (nd.kind === "store" || nd.kind === "decision") ? "dg-node dg-bare"
      : "dg-node";
      inner += `<div class="${cls}" data-el="text" data-node-id="${esc(nd.id)}" style="left:${nd.x}px;top:${nd.y}px;width:${nd.w}px;height:${nd.h}px;">${esc(nd.label)}</div>`;
    });
  } else if (b.type === "image") {
    const imgObj = typeof b.src === "string" ? { src: b.src, fit: b.fit, caption: b.caption } : b.src || {};
    const uri = resolveImageAsset(imgObj.src, ctx);
    const fit = imgObj.fit === "contain" ? "contain" : "cover";
    const caption = imgObj.caption || "";
    const ih = box.h - (caption ? 24 : 0);
    if (uri) inner += imgEl(0, 0, box.w, ih, uri, fit, "t-photo");
    else inner += shapeEl(0, 0, box.w, ih, "t-card");
    if (caption) inner += textEl(0, ih + 4, box.w, 20, "t-note", esc(caption));
  }
  return inner;
}

function renderPoster(s, ctx) {
  const { th, deck } = ctx;
  const BAND = Math.round(0.16 * CANVAS_H), FOOT = Math.round(0.05 * CANVAS_H);
  let inner = "";
  const bandText = isDark(th.c.primary) ? th.c.textDark : th.c.bgDark;
  inner += shapeEl(0, 0, CANVAS_W, BAND, "", `background:#${th.c.primary};`);
  inner += textEl(M, 16, 900, 62, "po-title", esc(s.title || ""), `color:#${bandText};font-family:${th.fHead};font-weight:700;font-size:${Math.round(th.h1 * 1.02)}px;line-height:1.12;`);
  if (s.subtitle) inner += textEl(M, 84, 900, 28, "", esc(s.subtitle), `color:${hexRgba(bandText, 0.8)};font-size:${Math.max(th.body, 14)}px;`);
  if (s.meta) inner += textEl(CANVAS_W - M - 380, 50, 380, 28, "", esc(s.meta), `color:#${th.c.accent};text-align:right;font-weight:600;font-size:14px;`);
  inner += shapeEl(0, BAND, CANVAS_W, 6, "", `background:#${th.c.accent};`);
  const footText = s.footer || deck.footer || "";
  inner += shapeEl(0, CANVAS_H - FOOT, CANVAS_W, FOOT, "", `background:#${th.c.ghost};`);
  if (footText) inner += textEl(M, CANVAS_H - FOOT + 8, 950, 22, "t-pagefoot", esc(footText));
  const free = { x: 8, y: BAND + 10, w: CANVAS_W - 16, h: CANVAS_H - FOOT - 10 - (BAND + 10) };
  const noteParts = [];
  let regionCount = 0;
  (s.regions || []).forEach((r) => {
    if (regionCount >= 6) { console.warn("poster: more than 6 regions, extra dropped"); return; }
    regionCount++;
    let rx = (Number(r.x) || 0) * CANVAS_W, ry = (Number(r.y) || 0) * CANVAS_H;
    let rw = (Number(r.w) || 0) * CANVAS_W, rh = (Number(r.h) || 0) * CANVAS_H;
    if (ry < free.y) { console.warn("poster: region reaches into the header band, clamped"); rh -= free.y - ry; ry = free.y; }
    if (ry + rh > free.y + free.h) { console.warn("poster: region reaches into the footer strip, clamped"); rh = free.y + free.h - ry; }
    if (rx < free.x) { rx = free.x; }
    if (rx + rw > free.x + free.w) { rw = free.x + free.w - rx; }
    inner += `<div data-el="region" style="left:${rx}px;top:${ry}px;width:${rw}px;height:${rh}px;overflow:hidden;position:absolute;">`;
    inner += posterBlock(r.block, { x: 0, y: 0, w: rw, h: rh }, ctx);
    inner += `</div>`;
    if (r.block) {
      if (r.block.type === "bullets" || r.block.type === "text" || r.block.type === "callout") {
        noteParts.push(r.block.text || (r.block.items || []).join(" "));
      } else if (r.block.type === "kpi") (r.block.items || []).forEach((it) => noteParts.push((it[0] || "") + " " + (it[1] || "")));
    }
  });
  const notes = [s.title || "", s.subtitle || "", ...noteParts].filter(Boolean);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

/* ---------- charts (multi-series native HTML/SVG) ---------- */

function legendRow(series, colors) {
  if (!series || !series.length) return "";
  let rows = "";
  series.forEach((s, i) => {
    rows += `<div class="lg-row"><span class="lg-swatch" style="background:#${colors[i % colors.length]}"></span>${esc(s.name || "Series " + (i + 1))}</div>`;
  });
  return `<div class="chart-legend" style="height:22px;margin-bottom:6px">${rows}</div>`;
}

function renderBarChart(box, chart, th, colors) {
  const labels = chart.labels || [];
  const series = chart.series || [{ name: chart.title || "Series 1", values: chart.values || [] }];
  const nLabels = Math.max(labels.length, 1);
  const maxV = Math.max(...series.flatMap((s) => s.values || []), 1);
  const legendH = series.length > 1 ? 28 : 0;
  const plotH = Math.max(box.h - legendH - 40, 40);
  let cols = "";
  labels.forEach((l, li) => {
    let bars = "";
    series.forEach((s, si) => {
      const v = (s.values || [])[li] || 0;
      const pct = Math.max(Math.round((v / maxV) * 100), 2);
      bars += `<div class="cb-col"><div class="cb-val">${esc(v)}</div><div class="cb-bar" style="height:${pct}%;background:#${colors[si % colors.length]}"></div></div>`;
    });
    cols += `<div class="cb-group">${bars}</div>`;
  });
  let labs = "";
  labels.forEach((l) => {
    labs += `<span>${esc(l)}</span>`;
  });
  return `<div class="chart chart-bar" data-el="chart" style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px">${legendRow(series, colors)}<div class="cb-plot" style="height:${plotH}px">${cols}</div><div class="cb-labels" style="height:30px">${labs}</div></div>`;
}

function renderLineChart(box, chart, th, colors) {
  const labels = chart.labels || [];
  const series = chart.series || [{ name: chart.title || "Series 1", values: chart.values || [] }];
  const n = Math.max(labels.length, 2);
  const w = box.w, h = box.h;
  const padL = 26, padR = 26, padT = 16 + (series.length > 1 ? 26 : 0), padB = 40;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxV = Math.max(...series.flatMap((s) => s.values || []), 1);
  let grid = "";
  for (let g = 0; g < 3; g++) {
    const gy = padT + (plotH * g) / 2;
    grid += `<line class="cl-grid" x1="${padL}" y1="${gy}" x2="${w - padR}" y2="${gy}"/>`;
  }
  let lines = "", dots = "", vals = "";
  series.forEach((s, si) => {
    const pts = (s.values || []).map((v, i) => {
      const x = padL + (n === 1 ? plotW / 2 : (i * plotW) / (n - 1));
      const y = padT + plotH - ((v || 0) / maxV) * plotH;
      return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, v };
    });
    const poly = pts.map((p) => `${p.x},${p.y}`).join(" ");
    lines += `<polyline class="cl-line" points="${poly}" style="stroke:#${colors[si % colors.length]}"/>`;
    pts.forEach((p) => {
      dots += `<circle class="cl-dot" cx="${p.x}" cy="${p.y}" r="4.5" style="fill:#${colors[si % colors.length]}"><title>${esc(p.v)}</title></circle>`;
      if (series.length === 1) vals += `<text class="cl-val" x="${p.x}" y="${p.y - 11}" text-anchor="middle">${esc(p.v)}</text>`;
    });
  });
  let labs = "";
  labels.forEach((l, i) => {
    const x = padL + (n === 1 ? plotW / 2 : (i * plotW) / (n - 1));
    labs += `<text class="cl-label" x="${x}" y="${h - 12}">${esc(l)}</text>`;
  });
  return `<div class="chart chart-line" data-el="chart" style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px"><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${grid}<line class="cl-axis" x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}"/>${lines}${dots}${vals}${labs}</svg>${legendRow(series, colors)}</div>`;
}

function renderDoughnutChart(box, chart, th, colors, asPie) {
  const first = (chart.series || [])[0] || { values: chart.values || [] };
  const values = first.values || [];
  const labels = chart.labels || [];
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const R = asPie ? 52 : 74;
  const SW = asPie ? 110 : 36;
  const C = 2 * Math.PI * R;
  const size = Math.min(box.h - 8, 220);
  let acc = 0;
  let segs = "";
  values.forEach((v, i) => {
    const frac = v / total;
    const len = frac * C;
    segs += `<circle cx="110" cy="110" r="${R}" fill="none" stroke="#${colors[i % colors.length]}" stroke-width="${SW}" stroke-dasharray="${len.toFixed(1)} ${(C - len).toFixed(1)}" stroke-dashoffset="${(-acc).toFixed(1)}"><title>${esc(labels[i] || "")} ${esc(v)}</title></circle>`;
    acc += len;
  });
  let legend = "";
  values.forEach((v, i) => {
    legend += `<div class="dn-row"><span class="dn-swatch" style="background:#${colors[i % colors.length]}"></span><span>${esc(labels[i] || "")}</span><span class="dn-pct">${Math.round((v / total) * 100)}%</span></div>`;
  });
  const cls = asPie ? "chart chart-pie" : "chart chart-doughnut";
  return `<div class="${cls}" data-el="chart" style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px"><svg width="${size}" height="${size}" viewBox="0 0 220 220"><g transform="rotate(-90 110 110)">${segs}</g></svg><div class="dn-legend">${legend}</div></div>`;
}

/** Normalize any chart spec into { chartType, labels, series } — content-schema single-series AND the rich multi-series shape. */
function normalizeChart(ch) {
  const out = {
    chartType: ch.chartType || ch.type || "bar",
    labels: ch.labels || [],
    series: ch.series || [{ name: ch.title || "Series 1", values: ch.values || [] }],
  };
  return out;
}

function chartEl(box, chart, th) {
  const norm = normalizeChart(chart);
  const type = ["bar", "line", "pie", "doughnut"].includes(norm.chartType) ? norm.chartType : "bar";
  const colors = th.accents;
  const fn = { bar: renderBarChart, line: renderLineChart, pie: (b, c) => renderDoughnutChart(b, c, th, colors, true), doughnut: (b, c) => renderDoughnutChart(b, c, th, colors, false) }[type];
  return fn(box, norm, th, colors);
}

/* ---------- shared page chrome (kicker / footer / brand / page number) ---------- */

function pageChrome(ctx, dark) {
  const { th, meta, deck } = ctx;
  const ba = meta.brand_assets || {};
  const foot = deck.footer || "";
  let inner = "";
  if (foot) inner += textEl(M, CANVAS_H - 34, 700, 22, "t-pagefoot", esc(foot));
  if (ba.logo_text) {
    inner += textEl(CANVAS_W - M - 220, 40, 220, 24, "t-brand", esc(ba.logo_text), `text-align:right;color:#${ba.logo_color || th.c.accent};font-size:14px`);
  }
  if (ctx.total) {
    inner += textEl(CANVAS_W - M - 140, CANVAS_H - 34, 140, 22, "t-pagefoot", esc(`${ctx.idx} / ${ctx.total}`), "text-align:right");
  }
  return inner;
}

function kickerEl(ctx, s) {
  if (!s.kicker) return "";
  return textEl(M, M - 28, 600, 22, "t-kicker", esc(s.kicker));
}

/* ---------- rich content block renderers (stacked layout) ---------- */

function blocksToInner(blocks, ctx, startY, availH, notes) {
  const { th, meta } = ctx;
  const pxIn = CANVAS_W / layoutWidthIn(meta);
  let inner = "";
  let y = startY;
  const gap = 20;
  blocks.forEach((b) => {
    const type = b.type || "plain";
    const h = Math.max(Math.round((b.h || 1.0) * pxIn), 56);
    switch (type) {
      case "paragraph":
        inner += textEl(M, y + 6, W, h - 8, "", esc(b.text || ""));
        notes.push(b.text || "");
        break;
      case "bullets": {
        const items = b.items || [];
        const rowH = Math.max(Math.floor((h - 8) / Math.max(items.length, 1)), 34);
        let cy = y + 4;
        items.forEach((it) => {
          inner += shapeEl(M + 4, cy + 8, 10, 10, "t-bullet-dot");
          inner += textEl(M + 26, cy, W - 30, rowH - 8, "t-bullet-text", esc(it));
          notes.push(it);
          cy += rowH;
        });
        break;
      }
      case "callout": {
        const col = th.scheme(b.scheme);
        inner += shapeEl(M, y, W, h, "t-callout", `background:${hexRgba(col, 0.14)};border-left:5px solid #${col}`);
        inner += textEl(M + 30, y + 8, W - 60, h - 16, "", esc(b.text || ""), `color:#${col};font-weight:600`);
        notes.push(b.text || "");
        break;
      }
      case "card_grid": {
        const items = b.items || [];
        const cols = b.cols || Math.min(items.length, 3);
        const gw = (W - 24 * (cols - 1)) / cols;
        const ch = b.cardH ? Math.round(b.cardH * pxIn) : h - 8;
        items.forEach((it, i) => {
          const [title, desc, scheme] = it;
          const col = th.scheme(scheme);
          const x = M + (i % cols) * (gw + 24);
          const yy = y + Math.floor(i / cols) * (ch + 16);
          inner += shapeEl(x, yy, gw, ch, "t-card");
          inner += textEl(x + 22, yy + 18, gw - 44, 30, "t-card-head", esc(title || ""), `color:#${col}`);
          inner += textEl(x + 22, yy + 54, gw - 44, ch - 66, "t-card-text", esc(desc || ""));
          notes.push((title || "") + ": " + (desc || ""));
        });
        break;
      }
      case "color_grid": {
        const items = b.items || [];
        const cols = b.cols || Math.min(items.length, 7);
        const gw = (W - 16 * (cols - 1)) / cols;
        const ch = b.cardH ? Math.round(b.cardH * pxIn) : h - 8;
        const chipH = Math.round(ch * 0.34);
        items.forEach((it, i) => {
          const x = M + i * (gw + 16);
          const yy = y + Math.floor(i / cols) * (ch + 16);
          inner += shapeEl(x, yy, gw, ch, "cg-card");
          inner += shapeEl(x, yy, gw, chipH, "cg-chip", `background:#${(it.color || it.hex || "").replace("#", "")}`);
          inner += textEl(x + 12, yy + chipH + 6, gw - 24, 22, "cg-label", esc(it.label || ""));
          inner += textEl(x + 12, yy + chipH + 28, gw - 24, 18, "cg-rgb", esc(it.rgb || ""));
          inner += textEl(x + 12, yy + chipH + 46, gw - 24, 18, "cg-rgb", esc((it.hex || "") + (it.color ? "  #" + it.color : "")));
          if (it.cmyk) inner += textEl(x + 12, yy + chipH + 64, gw - 24, 18, "cg-rgb", esc(it.cmyk));
          notes.push((it.label || "") + " " + (it.rgb || ""));
        });
        break;
      }
      case "icon_grid": {
        const items = b.items || [];
        const cols = b.cols || Math.min(items.length, 4);
        const gw = (W - 20 * (cols - 1)) / cols;
        const ch = b.cardH ? Math.round(b.cardH * pxIn) : h - 8;
        items.forEach((it, i) => {
          const col = th.scheme(it.scheme);
          const cardBg = meta.color_scheme && meta.color_scheme["card_" + String(it.scheme || "").toLowerCase()];
          const x = M + (i % cols) * (gw + 20);
          const yy = y + Math.floor(i / cols) * (ch + 16);
          inner += shapeEl(x, yy, gw, ch, "ig-card", cardBg ? `background:${hexRgba(cardBg, 0.35)}` : "");
          inner += shapeEl(x, yy, gw, 4, "ig-bar", `background:#${col}`);
          inner += textEl(x + 16, yy + 14, gw - 32, 34, "ig-icon", esc(it.icon || ""), `color:#${col}`);
          inner += textEl(x + 16, yy + 52, gw - 32, 26, "ig-label", esc(it.label || ""));
          inner += textEl(x + 16, yy + 80, gw - 32, ch - 92, "ig-desc", esc(it.desc || ""));
          notes.push((it.label || "") + ": " + (it.desc || ""));
        });
        break;
      }
      case "kpi": {
        const items = b.items || [];
        const n = Math.max(items.length, 1);
        const kw = (W - 20 * (n - 1)) / n;
        items.forEach((it, i) => {
          const [value, label, scheme] = it;
          const col = th.scheme(scheme);
          const x = M + i * (kw + 20);
          inner += shapeEl(x, y, kw, h, "t-kpi");
          inner += textEl(x + 20, y + 10, kw - 40, Math.round(h * 0.52), "k-value", esc(value || ""), `color:#${col}`);
          inner += textEl(x + 20, y + Math.round(h * 0.52) + 12, kw - 40, 24, "k-label", esc(label || ""));
          notes.push((label || "") + " " + (value || ""));
        });
        break;
      }
      case "step_flow": {
        const items = b.items || [];
        const n = Math.max(items.length, 1);
        const span = W / n;
        const nodeSize = Math.min(44, Math.round(h * 0.4));
        const lineY = y + nodeSize / 2 + 2;
        inner += shapeEl(M + span * 0.5, lineY - 2, W - span, 4, "tl-line");
        items.forEach((it, i) => {
          const [title, desc, scheme] = it;
          const col = th.scheme(scheme);
          const cx = M + span * i + span / 2;
          inner += shapeEl(cx - nodeSize / 2, y + 2, nodeSize, nodeSize, "sf-node", `background:#${col};line-height:${nodeSize}px;font-size:16px`);
          inner += textEl(cx - span / 2 + 10, y + nodeSize + 10, span - 20, 26, "sf-title", esc(String(i + 1).padStart(2, "0") + "  " + (title || "")), "text-align:center");
          inner += textEl(cx - span / 2 + 10, y + nodeSize + 38, span - 20, h - nodeSize - 44, "sf-desc", esc(desc || ""), "text-align:center");
          notes.push((title || "") + ": " + (desc || ""));
        });
        break;
      }
      default: {
        // plain {header, text} block (default family)
        const cols = blocks.length <= 2 ? blocks.length : 2;
        // handled by caller via renderContent grid; here single full-width card
        inner += shapeEl(M, y, W, h, "t-card");
        inner += textEl(M + 24, y + 18, W - 48, 30, "t-card-head", esc(b.header || ""), `color:#${th.c.accent}`);
        inner += textEl(M + 24, y + 54, W - 48, h - 64, "t-card-text", esc(b.text || ""));
        notes.push((b.header || "") + ": " + (b.text || ""));
      }
    }
    y += h + gap;
  });
  return { inner, y };
}

/* ---------- slide type renderers ---------- */

function renderCover(s, ctx) {
  const { th, meta, tplDir, deck } = ctx;
  const dark = th.darkCover;
  const title = s.title || deck.title || "Untitled";
  const sub = s.subtitle || deck.subtitle || "";
  const tagline = s.tagline || "";
  const dateVersion = s.date_version || s.date || "";
  const foot = s.kicker || s.footer || deck.footer || "";
  const byline = [deck.author, dateVersion].filter(Boolean).join("  ·  ");
  const ba = meta.brand_assets || {};
  const bgImg = ba.cover_bg ? readAssetDataUri(tplDir, ba.cover_bg) : null;

  let inner = "";
  const onImage = !!bgImg;
  // text color on a brand bg image follows background_light (the image is designed for it)
  const titleColor = onImage ? (isDark(th.c.bgLight) ? th.c.textDark : th.c.text) : dark ? th.c.textDark : th.c.text;
  if (bgImg) inner += `<img src="${bgImg}" data-el="img" data-bg-image="1" data-fit="cover" style="left:0;top:0;width:${CANVAS_W}px;height:${CANVAS_H}px">`;
  if (!onImage) inner += textEl(M, 88, 820, 26, "t-kicker", esc(foot || "PRESENTATION"));
  inner += shapeEl(M, 150, 96, 6, "t-rule");
  inner += textEl(M, 178, 1010, 190, "t-cover-title", esc(title), `color:#${titleColor}`);
  if (sub) inner += textEl(M, 396, 950, 46, "t-cover-sub", esc(sub), `color:#${titleColor}`);
  if (tagline) inner += textEl(M, 458, 950, 40, "t-cover-sub", esc(tagline), `font-size:16px;opacity:0.85;color:#${titleColor}`);
  if (dateVersion) inner += textEl(M, onImage ? 500 : 640, 950, 24, "t-foot", esc(dateVersion), `color:#${titleColor}`);
  if (!onImage && byline) inner += textEl(M, 640, 720, 24, "t-foot", esc(byline));
  if (!onImage && ba.logo_text) {
    inner += textEl(CANVAS_W - M - 260, 84, 260, 28, "t-brand", esc(ba.logo_text), `text-align:right;color:#${ba.logo_color || th.c.accent}`);
  }
  const notes = [title, sub, tagline].filter(Boolean).join("\n");
  return { html: `<section class="slide${dark ? " dark" : ""}" data-notes="${esc(notes)}">${inner}</section>` };
}

function renderAgenda(s, ctx) {
  const { th } = ctx;
  const title = s.title || "Agenda";
  const items = (s.items || []).map((it) => (typeof it === "string" ? { title: it } : it));
  let inner = textEl(M, M, W, 44, "t-title t-head", esc(title));
  const twoCol = items.length > 4;
  const colW = twoCol ? (W - 48) / 2 : W;
  const rowH = twoCol ? 88 : 92;
  const startY = M + 96;
  items.forEach((it, i) => {
    const col = twoCol ? Math.floor(i / Math.ceil(items.length / 2)) : 0;
    const row = twoCol ? i % Math.ceil(items.length / 2) : i;
    const x = M + col * (colW + 48);
    const y = startY + row * (rowH + 18);
    const num = it.num || String(i + 1).padStart(2, "0");
    const name = it.name || it.title || "";
    const page = it.page || "";
    inner += shapeEl(x, y + 6, 52, 52, "ag-num", "", "circle");
    inner += textEl(x, y + 6, 52, 52, "", esc(num), `text-align:center;line-height:52px;color:#${th.c.accent};font-family:${th.fHead};font-weight:700;font-size:19px`);
    inner += textEl(x + 72, y + 4, colW - 150, 34, "ag-item", esc(name));
    if (page) inner += textEl(x + colW - 92, y + 10, 92, 26, "ag-desc", esc(page), "text-align:right;font-weight:600");
    if (it.desc) inner += textEl(x + 72, y + 42, colW - 80, 30, "ag-desc", esc(it.desc));
  });
  inner += pageChrome(ctx, false);
  const notes = [title, ...items.map((it) => it.name || it.title || "")].join("\n");
  return { html: `<section class="slide" data-notes="${esc(notes)}">${inner}</section>` };
}

function renderSection(s, ctx, idx) {
  const { th, meta, tplDir } = ctx;
  // Follow the same lightness rule as renderClosing: when the deck's cover is a
  // (light) brand image, chapter dividers must not fall back to background_dark —
  // otherwise cover/section/closing render in mismatched styles.
  const imageCover = !!(meta.brand_assets && meta.brand_assets.cover_bg && fs.existsSync(path.join(tplDir, meta.brand_assets.cover_bg)));
  const dark = imageCover ? false : th.darkCover;
  const title = s.title || "";
  const sub = s.subtitle || "";
  let inner = textEl(CANVAS_W - M - 420, 120, 420, 300, "t-ghost-num t-head", esc(String(idx).padStart(2, "0")), `font-size:${Math.round(th.h1 * 4)}px;text-align:right`);
  inner += shapeEl(M, 296, 96, 6, "t-rule");
  inner += textEl(M, 330, 980, 100, "t-cover-title", esc(title));
  if (sub) inner += textEl(M, 452, 900, 44, "t-cover-sub", esc(sub));
  inner += pageChrome(ctx, dark);
  const notes = [title, sub].filter(Boolean).join("\n");
  return { html: `<section class="slide${dark ? " dark" : ""}" data-notes="${esc(notes)}">${inner}</section>` };
}

function renderContent(s, ctx) {
  const { th } = ctx;
  let inner = textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  let notes = [s.title || ""];
  const blocks = s.blocks || [];
  const startY = M + 92;
  const availH = CANVAS_H - startY - 56;
  if (blocks.length) {
    const hasTyped = blocks.some((b) => b.type);
    if (!hasTyped) {
      // plain {header, text} blocks → 2-column card grid (default family)
      const gap = 24;
      const cardW = blocks.length === 1 ? W : (W - gap) / 2;
      const rows = Math.ceil(blocks.length / 2);
      const cardH = Math.min(200, Math.floor((availH - gap * (rows - 1)) / rows));
      blocks.forEach((b, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = M + col * (cardW + gap);
        const y = startY + row * (cardH + gap);
        inner += shapeEl(x, y, cardW, cardH, "t-card");
        inner += textEl(x + 24, y + 20, cardW - 48, 30, "t-card-head", esc(b.header || ""), `color:#${th.c.accent}`);
        inner += textEl(x + 24, y + 58, cardW - 48, cardH - 70, "t-card-text", esc(b.text || ""));
        notes.push((b.header || "") + ": " + (b.text || ""));
      });
    } else {
      const r = blocksToInner(blocks, ctx, startY, availH, notes);
      inner += r.inner;
    }
  } else if ((s.bullets || []).length) {
    inner += bulletsHtml(s.bullets, M + 4, startY, W - 8, 56);
    s.bullets.forEach((b) => notes.push(b));
  } else if (s.text) {
    inner += textEl(M, startY, W, 300, "", esc(s.text));
    notes.push(s.text);
  }
  if (s.note) inner += textEl(M, CANVAS_H - M - 26, W, 26, "t-note", esc(s.note));
  if (s.conclusion) {
    const col = th.c.accent;
    inner += shapeEl(M, CANVAS_H - 118, W, 46, "t-conclusion", `background:${hexRgba(col, 0.12)};color:#${col}`);
    inner += textEl(M + 22, CANVAS_H - 108, W - 44, 28, "", esc(s.conclusion));
    notes.push(s.conclusion);
  }
  if (s.source) inner += textEl(M, s.conclusion ? CANVAS_H - 152 : CANVAS_H - M - 26, W, 22, "t-note", esc("Source: " + s.source));
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function renderTwoColumn(s, ctx) {
  const { th } = ctx;
  let inner = kickerEl(ctx, s) + textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  const notes = [s.title || ""];
  const colW = (W - 48) / 2;
  const top = M + 96;
  const colH = CANVAS_H - top - 56;
  inner += shapeEl(M, top, colW, colH, "t-card");
  const L = s.left || {};
  if (L.title) {
    inner += textEl(M + 28, top + 20, colW - 56, 28, "t-card-head", esc(L.title), `color:#${th.scheme(L.scheme)}`);
    notes.push(L.title);
  }
  if (L.text) {
    inner += textEl(M + 28, top + (L.title ? 54 : 28), colW - 56, colH - (L.title ? 82 : 56), "t-card-text", esc(L.text));
    notes.push(L.text);
  } else {
    (L.bullets || []).forEach((b, i) => {
      inner += shapeEl(M + 28, top + (L.title ? 62 : 30) + i * 58, 10, 10, "t-bullet-dot");
      inner += textEl(M + 50, top + (L.title ? 54 : 22) + i * 58, colW - 84, 50, "t-bullet-text", esc(b));
      notes.push(b);
    });
  }
  const R = s.right || {};
  if (!R.chart) {
    inner += shapeEl(M + colW + 48, top, colW, colH, "t-card");
  }
  if (R.title && !R.chart) {
    inner += textEl(M + colW + 76, top + 20, colW - 56, 28, "t-card-head", esc(R.title), `color:#${th.scheme(R.scheme)}`);
    notes.push(R.title);
  }
  if (R.chart) {
    inner += chartEl({ x: M + colW + 48, y: top, w: colW, h: colH }, R.chart, th);
    notes.push("Chart: " + (R.chart.title || R.chart.chartType || R.chart.type) + " — " + (R.chart.labels || []).join(", "));
  } else if ((R.kpis || []).length) {
    // start below the right-column title when one is set (same rule as the left column)
    const rTop = top + (R.title ? 54 : 0);
    const kStep = (colH - 24 - (R.title ? 54 : 0)) / Math.max(R.kpis.length, 1);
    R.kpis.forEach((k, i) => {
      const y = rTop + i * kStep;
      inner += shapeEl(M + colW + 48, y, colW, kStep - 12, "t-kpi");
      inner += textEl(M + colW + 72, y + 16, colW - 48, 24, "k-label", esc(k.label || ""));
      inner += textEl(M + colW + 72, y + 44, colW - 48, 46, "k-value", esc(k.value || ""));
      if (k.change) inner += textEl(M + colW + 72, y + 96, colW - 48, 22, "k-change", esc(k.change));
      notes.push((k.label || "") + " " + (k.value || "") + " " + (k.change || ""));
    });
  } else if ((R.bullets || []).length) {
    (R.bullets || []).forEach((b, i) => {
      inner += shapeEl(M + colW + 76, top + (R.title ? 62 : 30) + i * 58, 10, 10, "t-bullet-dot");
      inner += textEl(M + colW + 98, top + (R.title ? 54 : 22) + i * 58, colW - 84, 50, "t-bullet-text", esc(b));
      notes.push(b);
    });
  }
  let footY = CANVAS_H - 56;
  if (s.conclusion) {
    const col = th.c.accent;
    inner += shapeEl(M, footY - 52, W, 46, "t-conclusion", `background:${hexRgba(col, 0.12)};color:#${col}`);
    inner += textEl(M + 22, footY - 42, W - 44, 28, "", esc(s.conclusion));
    notes.push(s.conclusion);
    footY -= 58;
  }
  if (s.source) inner += textEl(M, footY - 26, W, 22, "t-note", esc("Source: " + s.source));
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function renderThreeColumn(s, ctx) {
  const { th } = ctx;
  let inner = textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  const notes = [s.title || ""];
  const cols = s.columns || s.cols || [];
  const top = M + 96;
  const colH = CANVAS_H - top - 56;
  const n = Math.max(cols.length, 3);
  const cw = (W - 24 * (Math.min(cols.length, 3) - 1)) / Math.min(cols.length, 3);
  cap(cols, 3, "three_column.columns", ctx).forEach((c, i) => {
    const x = M + i * (cw + 24);
    inner += shapeEl(x, top, cw, colH, "t-card");
    inner += textEl(x + 24, top + 22, cw - 48, 32, "t-card-head", esc(c.title || c.header || ""), `color:#${th.c.accent}`);
    if ((c.items || []).length) {
      (c.items || []).forEach((it, j) => {
        inner += shapeEl(x + 24, top + 76 + j * 52, 10, 10, "t-bullet-dot");
        inner += textEl(x + 46, top + 68 + j * 52, cw - 70, 44, "t-bullet-text", esc(it));
        notes.push((c.title || "") + " — " + it);
      });
    } else if (c.text) {
      inner += textEl(x + 24, top + 64, cw - 48, colH - 90, "t-card-text", esc(c.text));
      notes.push((c.title || "") + ": " + c.text);
    }
  });
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function renderData(s, ctx) {
  const { th, meta } = ctx;
  let inner = kickerEl(ctx, s) + textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  const notes = [s.title || ""];
  const pxIn = CANVAS_W / layoutWidthIn(meta);

  // table variant (headers + rows) — gen_ppt data pages draw real tables
  if ((s.rows || []).length && (s.headers || []).length) {
    const headers = s.headers;
    const colX = (s.col_x || headers.map((_, i) => 0.5 + i * 2)).map((v) => Math.round(v * pxIn));
    const colW = (s.col_w || headers.map(() => 3)).map((v) => Math.round(v * pxIn));
    const rowH = Math.max(Math.round((s.row_h || 0.7) * pxIn), 44);
    const top = M + 96;
    const zebra = th.c.surface;
    headers.forEach((hd, i) => {
      inner += shapeEl(colX[i], top, colW[i], rowH, "", `background:#${th.c.primary}`);
      inner += textEl(colX[i] + 16, top + rowH / 2 - 12, colW[i] - 32, 24, "", esc(hd), `color:#${th.c.textDark};font-weight:700;font-size:13px`);
      notes.push(hd);
    });
    (s.rows || []).forEach((row, ri) => {
      const y = top + rowH * (ri + 1);
      if (ri % 2 === 1) inner += shapeEl(colX[0], y, colX[headers.length - 1] + colW[headers.length - 1] - colX[0], rowH, "", `background:#${zebra}`);
      row.forEach((cellText, ci) => {
        inner += textEl(colX[ci] + 16, y + rowH / 2 - 12, (colW[ci] || 200) - 32, 24, "", esc(cellText), "font-size:13px");
        notes.push(cellText);
      });
    });
    const afterTable = top + rowH * ((s.rows || []).length + 1);
    if (s.conclusion) {
      const col = th.c.accent;
      inner += shapeEl(M, afterTable + 20, W, 52, "t-conclusion", `background:${hexRgba(col, 0.12)};color:#${col}`);
      inner += textEl(M + 22, afterTable + 32, W - 44, 30, "", esc(s.conclusion));
      notes.push(s.conclusion);
    }
    if (s.source) inner += textEl(M, CANVAS_H - M - 26, W, 22, "t-note", esc("Source: " + s.source));
    inner += pageChrome(ctx, false);
    return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
  }

  const kpis = cap(s.kpis, 4, "data.kpis", ctx);
  const gap = 24;
  const kpiW = kpis.length ? (W - gap * (kpis.length - 1)) / kpis.length : 0;
  const kpiH = 150;
  kpis.forEach((k, i) => {
    const x = M + i * (kpiW + gap);
    inner += shapeEl(x, M + 92, kpiW, kpiH, "t-kpi");
    inner += textEl(x + 22, M + 112, kpiW - 44, 24, "k-label", esc(k.label || ""));
    inner += textEl(x + 22, M + 140, kpiW - 44, 54, "k-value", esc(k.value || ""));
    if (k.change) inner += textEl(x + 22, M + 200, kpiW - 44, 22, "k-change", esc(k.change));
    notes.push((k.label || "") + " " + (k.value || "") + " " + (k.change || ""));
  });
  if (s.chart) {
    const chartTop = M + 92 + kpiH + 28;
    inner += chartEl({ x: M, y: chartTop, w: W, h: CANVAS_H - chartTop - 56 }, s.chart, th);
    notes.push("Chart: " + (s.chart.title || s.chart.chartType || s.chart.type) + " — " + (s.chart.labels || []).join(", "));
  }
  if (s.source) inner += textEl(M, CANVAS_H - M - 26, W, 22, "t-note", esc("Source: " + s.source));
  if (s.conclusion) {
    const col = th.c.accent;
    inner += shapeEl(M, CANVAS_H - 118, W, 46, "t-conclusion", `background:${hexRgba(col, 0.12)};color:#${col}`);
    inner += textEl(M + 22, CANVAS_H - 108, W - 44, 28, "", esc(s.conclusion));
    notes.push(s.conclusion);
  }
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function renderKpi(s, ctx) {
  const { th } = ctx;
  let inner = kickerEl(ctx, s) + textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  const notes = [s.title || ""];
  const items = cap(s.items, 4, "kpi.items", ctx);
  const gap = 24;
  const kw = items.length ? (W - gap * (items.length - 1)) / items.length : 0;
  const top = M + 96;
  const kh = 240;
  items.forEach((it, i) => {
    const col = th.scheme(it.scheme);
    const x = M + i * (kw + gap);
    const cardBg = meta_card(ctx, it.scheme);
    inner += shapeEl(x, top, kw, kh, "t-kpi", cardBg ? `background:${hexRgba(cardBg, 0.4)}` : "");
    inner += textEl(x + 22, top + 34, kw - 44, 76, "k-value", esc(it.value || ""), `color:#${col}`);
    inner += textEl(x + 22, top + 124, kw - 44, 46, "k-label", esc(it.label || ""));
    if (it.change) inner += textEl(x + 22, top + 178, kw - 44, 40, "k-change", esc(it.change), `color:#${col}`);
    notes.push((it.label || "") + " " + (it.value || "") + " " + (it.change || ""));
  });
  if (s.conclusion) {
    const col = th.c.accent;
    inner += shapeEl(M, CANVAS_H - 132, W, 52, "t-conclusion", `background:${hexRgba(col, 0.12)};color:#${col}`);
    inner += textEl(M + 22, CANVAS_H - 120, W - 44, 30, "", esc(s.conclusion));
    notes.push(s.conclusion);
  }
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function meta_card(ctx, scheme) {
  return ctx.th.cardScheme(scheme);
}

function renderChartPage(s, ctx) {
  const { th } = ctx;
  let inner = kickerEl(ctx, s) + textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  const notes = [s.title || ""];
  const top = M + 96;
  const chartH = CANVAS_H - top - (s.conclusion ? 116 : 56) - (s.source ? 26 : 0);
  if ((s.charts || []).length > 1) {
    // combo layout: side-by-side
    const gap = 32;
    const w = (W - gap) / s.charts.length;
    s.charts.forEach((ch, i) => {
      const box = { x: M + i * (w + gap), y: top, w, h: chartH };
      const one = { chartType: ch.chartType, labels: ch.labels, series: ch.series, title: ch.chartTitle };
      inner += textEl(box.x, top, w, 26, "t-muted", esc(ch.chartTitle || ""), `font-weight:600;font-size:15px`);
      inner += chartEl({ x: box.x, y: top + 30, w, h: chartH - 30 }, one, th);
      notes.push((ch.chartTitle || "") + " " + (ch.labels || []).join(", "));
    });
  } else {
    const one = { chartType: s.chartType, labels: s.labels, series: s.series, title: s.title };
    inner += chartEl({ x: M, y: top, w: W, h: chartH }, one, th);
    notes.push((s.title || "") + " " + (s.labels || []).join(", "));
  }
  let yFooter = CANVAS_H - 56;
  if (s.source) {
    inner += textEl(M, yFooter - 26, W, 22, "t-note", esc("Source: " + s.source));
    notes.push("Source: " + s.source);
    yFooter -= 26;
  }
  if (s.conclusion) {
    const col = th.c.accent;
    inner += shapeEl(M, yFooter - 52, W, 52, "t-conclusion", `background:${hexRgba(col, 0.12)};color:#${col}`);
    inner += textEl(M + 22, yFooter - 40, W - 44, 30, "", esc(s.conclusion));
    notes.push(s.conclusion);
  }
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function renderTeam(s, ctx) {
  const { th } = ctx;
  let inner = kickerEl(ctx, s) + textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  const notes = [s.title || ""];
  const members = cap(s.members, 4, "team.members", ctx);
  const gap = 24;
  const mw = members.length ? (W - gap * (members.length - 1)) / members.length : 0;
  const top = M + 96;
  const mh = 300;
  members.forEach((m, i) => {
    const col = th.scheme(m.scheme);
    const cardBg = meta_card(ctx, m.scheme);
    const x = M + i * (mw + gap);
    inner += shapeEl(x, top, mw, mh, "t-card", cardBg ? `background:${hexRgba(cardBg, 0.4)}` : "");
    inner += shapeEl(x + mw / 2 - 36, top + 28, 72, 72, "tm-avatar", `background:#${col};line-height:72px;font-size:26px`);
    inner += textEl(x + mw / 2 - 36, top + 28, 72, 72, "", esc((m.name || "?").slice(0, 1)), `text-align:center;line-height:72px`);
    inner += textEl(x + 20, top + 112, mw - 40, 30, "tm-name", esc(m.name || ""), "text-align:center");
    inner += textEl(x + 20, top + 146, mw - 40, 26, "tm-role", esc(m.role || ""), `text-align:center;color:#${col}`);
    inner += textEl(x + 20, top + 180, mw - 40, 80, "tm-desc", esc(m.desc || ""), "text-align:center");
    notes.push((m.name || "") + " " + (m.role || "") + " " + (m.desc || ""));
  });
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function renderQuote(s, ctx) {
  const { th } = ctx;
  let inner = textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  const notes = [s.title || ""];
  inner += textEl(M, 210, 120, 90, "qt-mark", "“", `font-size:${Math.round(th.h1 * 1.6)}px`);
  inner += textEl(M + 90, 250, W - 180, 160, "qt-text t-head", esc(s.quote || ""), `font-size:${Math.round(th.h2 * 0.95)}px`);
  if (s.author) inner += textEl(M + 90, 440, W - 180, 32, "qt-author", esc("— " + s.author));
  inner += shapeEl(M, 500, 96, 6, "t-rule");
  if (s.source) inner += textEl(M, 640, W, 22, "t-note", esc("Source: " + s.source));
  notes.push(s.quote || "");
  if (s.author) notes.push(s.author);
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function renderComparison(s, ctx) {
  const { th } = ctx;
  let inner = textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  const notes = [s.title || ""];
  const cardW = (W - 40) / 2;
  const top = M + 96;
  const cardH = CANVAS_H - top - 56;
  ["left", "right"].forEach((side, i) => {
    const c = s[side] || {};
    const x = M + i * (cardW + 40);
    inner += shapeEl(x, top, cardW, cardH, "t-card");
    inner += textEl(x + 28, top + 26, cardW - 56, 34, "t-card-head", esc(c.title || ""), `color:#${th.scheme(c.scheme)}`);
    ((c.items || c.bullets || [])).forEach((it, j) => {
      inner += shapeEl(x + 28, top + 84 + j * 62, 10, 10, "t-bullet-dot");
      inner += textEl(x + 50, top + 76 + j * 62, cardW - 84, 54, "t-bullet-text", esc(it));
      notes.push((c.title || "") + " — " + it);
    });
  });
  let footY = CANVAS_H - 56;
  if (s.conclusion) {
    const col = th.c.accent;
    inner += shapeEl(M, footY - 52, W, 46, "t-conclusion", `background:${hexRgba(col, 0.12)};color:#${col}`);
    inner += textEl(M + 22, footY - 42, W - 44, 28, "", esc(s.conclusion));
    notes.push(s.conclusion);
    footY -= 58;
  }
  if (s.source) inner += textEl(M, footY - 26, W, 22, "t-note", esc("Source: " + s.source));
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function renderTimeline(s, ctx) {
  const { th } = ctx;
  let inner = textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  const notes = [s.title || ""];
  const rawSteps = s.steps || s.items || [];
  const steps = cap(rawSteps, 5, "timeline.steps", ctx).map((st) => ({
    date: st.date || st.time || "",
    title: st.title || st.label || "",
    desc: st.desc || "",
    scheme: st.scheme || "",
  }));
  const n = Math.max(steps.length, 1);
  const span = W / n;
  const lineY = 348;
  inner += shapeEl(M + span * 0.5, lineY, W - span, 4, "tl-line");
  steps.forEach((st, i) => {
    const cx = M + span * i + span / 2;
    const col = th.scheme(st.scheme);
    inner += textEl(cx - span / 2 + 12, lineY - 56, span - 24, 26, "tl-date", esc(st.date || ""), "text-align:center");
    inner += shapeEl(cx - 26, lineY - 24, 52, 52, "tl-node", `background:#${col}`, "circle");
    inner += textEl(cx - 26, lineY - 24, 52, 52, "", esc(String(i + 1)), `text-align:center;line-height:52px;font-family:${th.fHead}`);
    inner += textEl(cx - span / 2 + 12, lineY + 48, span - 24, 56, "tl-title", esc(st.title || ""));
    if (st.desc) inner += textEl(cx - span / 2 + 12, lineY + 108, span - 24, 84, "tl-desc", esc(st.desc));
    notes.push((st.date ? st.date + ": " : "") + (st.title || "") + (st.desc ? " — " + st.desc : ""));
  });
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function renderClosing(s, ctx) {
  const { th, meta, tplDir, deck } = ctx;
  const ba = meta.brand_assets || {};
  // closing follows the cover's lightness: image-based (light) brand covers get a
  // light closing too — their end_bg assets are usually transparent placeholders
  const imageCover = !!(ba.cover_bg && fs.existsSync(path.join(tplDir, ba.cover_bg)));
  const dark = imageCover ? false : th.darkCover;
  const title = s.title || "Thank You";
  let inner = "";
  const endBg = !imageCover && ba.end_bg ? readAssetDataUri(tplDir, ba.end_bg) : null;
  if (endBg) inner += `<img src="${endBg}" data-el="img" data-bg-image="1" data-fit="cover" style="left:0;top:0;width:${CANVAS_W}px;height:${CANVAS_H}px">`;
  inner += shapeEl(CANVAS_W / 2 - 48, 268, 96, 6, "t-rule");
  inner += textEl(CANVAS_W / 2 - 500, 296, 1000, 100, "t-cover-title", esc(title), "text-align:center");
  if (s.tagline) inner += textEl(CANVAS_W / 2 - 450, 416, 900, 32, "t-cover-sub", esc(s.tagline), "text-align:center");
  else if (s.contact) inner += textEl(CANVAS_W / 2 - 450, 416, 900, 32, "t-cover-sub", esc(s.contact), "text-align:center");
  if (s.tagline && s.contact) inner += textEl(CANVAS_W / 2 - 450, 456, 900, 30, "t-cover-sub", esc(s.contact), "text-align:center;font-size:16px");
  const foot = s.footer || deck.footer || "";
  if (foot) inner += textEl(CANVAS_W / 2 - 400, 640, 800, 24, "t-foot", esc(foot), "text-align:center");
  if (ba.logo_text) {
    inner += textEl(CANVAS_W - M - 260, 640, 260, 28, "t-brand", esc(ba.logo_text), `text-align:right;color:#${ba.logo_color || th.c.accent}`);
  }
  const notes = [title, s.contact || ""].filter(Boolean).join("\n");
  return { html: `<section class="slide${dark ? " dark" : ""}" data-notes="${esc(notes)}">${inner}</section>` };
}

function renderImageText(s, ctx) {
  const { th } = ctx;
  let inner = kickerEl(ctx, s) + textEl(M, M, W, 44, "t-title t-head", esc(s.title || ""));
  const notes = [s.title || ""];
  const colW = (W - 48) / 2;
  const top = M + 96;
  const colH = CANVAS_H - top - 56;
  const imgObj = typeof s.image === "string" ? { src: s.image } : s.image || {};
  const uri = resolveImageAsset(imgObj.src, ctx);
  const fit = imgObj.fit === "contain" ? "contain" : "cover";
  const caption = imgObj.caption || "";
  const hasText = !!(s.text || (s.bullets || []).length);
  // 50/50 split of the content area; `side` decides which half holds the image (default right)
  const imgX = hasText ? (s.side === "left" ? M : M + colW + 48) : M;
  const txtX = s.side === "left" ? M + colW + 48 : M;
  const imgW = hasText ? colW : W;
  // reserve caption row and conclusion-strip clearance so they never collide
  const imgH = colH - (caption ? 30 : 0) - (s.conclusion ? 52 : 0);
  if (uri) {
    inner += imgEl(imgX, top, imgW, imgH, uri, fit, "t-photo");
  } else {
    inner += shapeEl(imgX, top, imgW, imgH, "t-card");
    inner += textEl(imgX + 24, top + imgH / 2 - 14, imgW - 48, 28, "t-note", esc("image unavailable: " + path.basename(String(imgObj.src || ""))), "text-align:center");
  }
  if (caption) {
    inner += textEl(imgX, top + imgH + 8, imgW, 22, "t-note", esc(caption));
    notes.push(caption);
  }
  if (s.text) {
    inner += textEl(txtX, top, colW - 8, 150, "", esc(s.text));
    notes.push(s.text);
  }
  if ((s.bullets || []).length) {
    const by = top + (s.text ? 170 : 8);
    inner += bulletsHtml(s.bullets, txtX + 4, by, colW - 8, 56);
    s.bullets.forEach((b) => notes.push(b));
  }
  let footY = CANVAS_H - 56;
  if (s.conclusion) {
    const col = th.c.accent;
    inner += shapeEl(M, footY - 52, W, 46, "t-conclusion", `background:${hexRgba(col, 0.12)};color:#${col}`);
    inner += textEl(M + 22, footY - 42, W - 44, 28, "", esc(s.conclusion));
    notes.push(s.conclusion);
    footY -= 58;
  }
  if (s.source) inner += textEl(M, footY - 26, W, 22, "t-note", esc("Source: " + s.source));
  inner += pageChrome(ctx, false);
  return { html: `<section class="slide" data-notes="${esc(notes.join("\n"))}">${inner}</section>` };
}

function renderFullImage(s, ctx) {
  const { th } = ctx;
  const imgObj = typeof s.image === "string" ? { src: s.image } : s.image || {};
  const uri = resolveImageAsset(imgObj.src, ctx);
  const fit = imgObj.fit === "contain" ? "contain" : "cover";
  let inner = "";
  if (uri) {
    inner += imgEl(0, 0, CANVAS_W, CANVAS_H, uri, fit);
  } else {
    inner += shapeEl(0, 0, CANVAS_W, CANVAS_H, "", `background:#${th.c.ghost}`);
    inner += textEl(CANVAS_W / 2 - 300, CANVAS_H / 2 - 14, 600, 28, "t-note", esc("image unavailable: " + path.basename(String(imgObj.src || ""))), "text-align:center");
  }
  const title = s.title || "";
  const caption = s.caption || "";
  const source = s.source || "";
  const hasOverlay = !!(title || caption || source);
  if (hasOverlay) {
    if (uri) inner += shapeEl(0, CANVAS_H * 0.42, CANVAS_W, CANVAS_H * 0.58, "t-scrim");
    if (title) inner += textEl(M, CANVAS_H - 170, W, 66, "t-cover-title", esc(title), uri ? "color:#FFFFFF" : `color:#${th.c.textDark}`);
    if (caption) inner += textEl(M, CANVAS_H - 92, W, 26, uri ? "t-imgcap" : "", esc(caption), uri ? "" : `color:#${th.c.mutedDark}`);
    if (source) inner += textEl(M, CANVAS_H - 60, W, 20, uri ? "t-imgcap" : "t-note", esc("Source: " + source), uri ? "font-size:11px;opacity:0.75" : "");
  }
  // no chrome on full_image in either engine (pure photo pages stay clean)
  const notes = [title, caption].filter(Boolean).join("\n");
  // always dark: contain letterbox and overlay text sit on --c-bg-dark / scrim
  return { html: `<section class="slide dark" data-notes="${esc(notes)}">${inner}</section>` };
}

const RENDERERS = {
  cover: renderCover,
  agenda: renderAgenda,
  section: renderSection,
  content: renderContent,
  two_column: renderTwoColumn,
  three_column: renderThreeColumn,
  data: renderData,
  kpi: renderKpi,
  chart: renderChartPage,
  team: renderTeam,
  quote: renderQuote,
  comparison: renderComparison,
  timeline: renderTimeline,
  image_text: renderImageText,
  full_image: renderFullImage,
  diagram: renderDiagram,
  poster: renderPoster,
  closing: renderClosing,
};

/* ---------- deck shell ---------- */

function deckShell(th, inner) {
  const css = `
html, body { height: 100%; }
body { margin: 0; background: #17191d; overflow: hidden; display: flex; align-items: center; justify-content: center; }
#deck { width: ${CANVAS_W}px; height: ${CANVAS_H}px; position: relative; transform-origin: center center; }
.slide { display: none; box-shadow: 0 20px 60px rgba(0,0,0,0.45); }
.slide.active { display: block; }
#deck-ui { position: fixed; left: 0; right: 0; bottom: 0; height: 34px; display: flex; align-items: center; gap: 14px; padding: 0 16px; color: #8b93a1; font: 12px/1 -apple-system, "Segoe UI", sans-serif; user-select: none; }
#deck-bar-wrap { flex: 1; height: 3px; background: rgba(255,255,255,0.14); border-radius: 2px; overflow: hidden; }
#deck-bar { height: 100%; width: 0; background: #${th.c.accent}; }
@media print {
  html, body { height: auto; background: #fff; overflow: visible; display: block; }
  #deck { width: auto; height: auto; transform: none !important; }
  #deck-ui { display: none; }
  .slide { display: block !important; box-shadow: none; page-break-after: always; margin: 0 auto; }
  @page { size: ${CANVAS_W}px ${CANVAS_H}px; margin: 0; }
}
`;
  const js = `
(function () {
  var slides = Array.prototype.slice.call(document.querySelectorAll("section.slide"));
  var i = 0;
  var deck = document.getElementById("deck");
  var bar = document.getElementById("deck-bar");
  var counter = document.getElementById("deck-counter");
  function show(n) {
    i = Math.max(0, Math.min(slides.length - 1, n));
    slides.forEach(function (s, k) { s.classList.toggle("active", k === i); });
    if (bar) bar.style.width = (((i + 1) / slides.length) * 100).toFixed(1) + "%";
    if (counter) counter.textContent = (i + 1) + " / " + slides.length;
    if (history.replaceState) history.replaceState(null, "", "#" + (i + 1));
  }
  function fit() {
    var s = Math.min(window.innerWidth / ${CANVAS_W}, window.innerHeight / ${CANVAS_H});
    deck.style.transform = "scale(" + s + ")";
  }
  window.addEventListener("resize", fit);
  document.addEventListener("keydown", function (e) {
    if (["ArrowRight", "ArrowDown", "PageDown", " "].indexOf(e.key) >= 0) { e.preventDefault(); show(i + 1); }
    else if (["ArrowLeft", "ArrowUp", "PageUp"].indexOf(e.key) >= 0) { e.preventDefault(); show(i - 1); }
    else if (e.key === "Home") show(0);
    else if (e.key === "End") show(slides.length - 1);
    else if (e.key === "f" || e.key === "F") { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest("a")) return;
    show(e.clientX < window.innerWidth * 0.3 ? i - 1 : i + 1);
  });
  window.addEventListener("hashchange", function () {
    var n = parseInt(location.hash.slice(1), 10);
    if (n) show(n - 1);
  });
  fit();
  var start = parseInt(location.hash.slice(1), 10);
  show(start ? start - 1 : 0);
})();
`;
  return `
<div id="deck">
${inner}
</div>
<div id="deck-ui">
  <span id="deck-counter"></span>
  <div id="deck-bar-wrap"><div id="deck-bar"></div></div>
  <span>← → Page · Click · F Fullscreen · Cmd/Ctrl+P Export PDF</span>
</div>
<style>${css}</style>
<script>${js}</script>`;
}

/**
 * Render the deck to a single self-contained HTML file (the final artifact).
 * @returns {{ html: string, slideCount: number }}
 */
function renderDeck(content, meta, tplDir, contentDir) {
  const th = buildTheme(meta);
  const ctx = { th, meta, tplDir, deck: content.meta || {}, contentDir: contentDir || null };
  const supported = meta.supported_slide_types || Object.keys(RENDERERS);
  let sectionIdx = 0;
  const sections = content.slides.map((s, idx) => {
    let fn = RENDERERS[s.type];
    // unknown type → content, never error (the entry point has already warned about it)
    if (!fn || !supported.includes(s.type)) fn = RENDERERS.content;
    if (s.type === "section") sectionIdx += 1;
    ctx.idx = idx + 1;
    ctx.total = content.slides.length;
    return fn(s, ctx, sectionIdx).html;
  });
  let css = baseCss(th).replace("--COLORVARS--", colorVars(th));
  const themeCssPath = path.join(tplDir, "theme.css");
  if (fs.existsSync(themeCssPath)) css += "\n/* template theme.css */\n" + fs.readFileSync(themeCssPath, "utf8");
  const title = (content.meta && content.meta.title) || "Deck";
  const html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>${esc(title)}</title><style>${css}</style></head><body>\n` +
    deckShell(th, sections.join("\n")) +
    `\n</body></html>`;
  return { html, slideCount: content.slides.length };
}

module.exports = { renderDeck, buildTheme, CANVAS_W, CANVAS_H, M, pt2px, layoutWidthIn };
