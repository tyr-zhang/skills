#!/usr/bin/env node
/**
 * html-pptx-writer unified render entry point.
 *
 * Usage:
 *   node scripts/render_html_template.js --template default/executive --content content.json --out deck.html
 *   node scripts/render_html_template.js --template executive --content content.json --out deck.html
 *
 * Same CLI contract and template resolution as pptx-writer's render_template.js.
 * The OUTPUT IS THE ARTIFACT: a single self-contained deck.html with navigation,
 * progress UI and print-to-PDF support. No browser engine, no npm runtime deps —
 * pure Node stdlib. Charts render natively as HTML/SVG; theme comes from the
 * template's meta.json (identical files to pptx-writer).
 *
 * Optional environment: CHROME_PATH is not needed. Open the deck in any browser;
 * arrow keys / click to navigate, F for fullscreen, Cmd/Ctrl+P to export PDF.
 */

"use strict";

const fs = require("fs");
const path = require("path");

const SKILL_ROOT = path.resolve(__dirname, "..");
const TEMPLATES_DIR = path.join(SKILL_ROOT, "templates");

function fail(msg) {
  console.error("render_html_template: " + msg);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--template" || a === "-t") args.template = argv[++i];
    else if (a === "--content" || a === "-c") args.content = argv[++i];
    else if (a === "--out" || a === "--output" || a === "-o") args.out = argv[++i];
    else args._.push(a);
  }
  return args;
}

/** Resolve the template directory: by relative path first, then a global search by meta.json id. */
function resolveTemplateDir(idOrPath) {
  const candidates = [
    path.resolve(TEMPLATES_DIR, idOrPath),
    path.resolve(process.cwd(), idOrPath),
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, "meta.json"))) return c;
  }
  if (fs.existsSync(TEMPLATES_DIR)) {
    const walk = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!e.isDirectory() || e.name.startsWith("_") || e.name === "examples") continue;
        const full = path.join(dir, e.name);
        const metaP = path.join(full, "meta.json");
        if (fs.existsSync(metaP)) {
          try {
            const meta = JSON.parse(fs.readFileSync(metaP, "utf8"));
            if (meta.id === idOrPath) return full;
          } catch (_) { /* skip bad meta */ }
        }
        const nested = walk(full);
        if (nested) return nested;
      }
      return null;
    };
    return walk(TEMPLATES_DIR);
  }
  return null;
}

function validateContent(content) {
  if (!content || typeof content !== "object") fail("content JSON root must be an object");
  if (!Array.isArray(content.slides) || content.slides.length === 0) {
    fail("content.slides must be a non-empty array");
  }
  content.slides.forEach((s, i) => {
    if (!s || typeof s !== "object" || typeof s.type !== "string") {
      fail(`slides[${i}] is missing a type field (string)`);
    }
  });
  return true;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.template) fail("Missing --template <template id or path>, e.g. default/executive");
  if (!args.content) fail("Missing --content <content.json path>");
  if (!args.out) fail("Missing --out <output deck.html path>");

  const tplDir = resolveTemplateDir(args.template);
  if (!tplDir) fail(`Template not found: ${args.template} (run scripts/list_templates.py first to see available templates)`);

  let meta;
  try {
    meta = JSON.parse(fs.readFileSync(path.join(tplDir, "meta.json"), "utf8"));
  } catch (e) {
    fail(`Failed to read template meta.json: ${e.message}`);
  }

  let content;
  try {
    content = JSON.parse(fs.readFileSync(path.resolve(args.content), "utf8"));
  } catch (e) {
    fail(`Failed to read/parse content: ${e.message}`);
  }
  validateContent(content);

  const supported = meta.supported_slide_types || [];
  if (supported.length) {
    const unsupported = content.slides
      .map((s, i) => [i + 1, s.type])
      .filter(([, t]) => !supported.includes(t));
    if (unsupported.length) {
      console.warn(`WARNING: slide(s) ${unsupported.map(([i, t]) => `#${i} ("${t}")`).join(", ")} use a type that template "${meta.id || args.template}" does not implement; each one renders as a plain content page and loses its intended layout. Use an implemented type (${supported.join(", ")}) or restructure the page — see references/page-selection.md.`);
    }
  }

  const engine = require(path.join(__dirname, "lib", "html_engine.js"));
  const contentDir = path.dirname(path.resolve(args.content));
  const { html, slideCount } = engine.renderDeck(content, meta, tplDir, contentDir);

  const outAbs = path.resolve(args.out);
  fs.writeFileSync(outAbs, html, "utf8");
  const kb = Math.round((fs.statSync(outAbs).size / 1024) * 10) / 10;
  console.log(`OK generated: ${outAbs} (template: ${args.template}, ${slideCount} slides, self-contained HTML deck — open in any browser, Cmd/Ctrl+P to export PDF)`);
}

main();
