#!/usr/bin/env node
/**
 * pptx-writer unified render entry point.
 *
 * Usage:
 *   node scripts/render_template.js --template default/executive --content content.json --out out.pptx
 *   node scripts/render_template.js --template executive --content content.json --out out.pptx
 *
 * Responsibilities:
 *   1. Resolve the template directory (supports group paths like default/executive or a bare id searched globally)
 *   2. Make sure pptxgenjs resolves from the template directory (self-restart with NODE_PATH when needed)
 *   3. Validate the basic structure of the content JSON
 *   4. require the template's gen_ppt.js and call createPresentation(content, options)
 *
 * When a template only has spec.md and no gen_ppt.js, exit with an error — the model should
 * write the generation script from the spec at that point.
 */

"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const SKILL_ROOT = path.resolve(__dirname, "..");
const TEMPLATES_DIR = path.join(SKILL_ROOT, "templates");

function fail(msg) {
  console.error("render_template: " + msg);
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
    if (fs.existsSync(path.join(c, "gen_ppt.js")) || fs.existsSync(path.join(c, "meta.json"))) {
      return c;
    }
  }
  // Global search by id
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
    const found = walk(TEMPLATES_DIR);
    if (found) return found;
  }
  return null;
}

/** Locate the node_modules containing pptxgenjs (returns its absolute module path), or null. */
function resolvePptxgenjs(extraPaths) {
  const paths = [path.join(SKILL_ROOT, "node_modules"), path.join(process.cwd(), "node_modules"),
    path.join(process.env.HOME || "", "node_modules"), ...(extraPaths || [])];
  const envNp = (process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean);
  try {
    return require.resolve("pptxgenjs");
  } catch (_) { /* fallthrough */ }
  for (const p of [...paths, ...envNp]) {
    try {
      return require.resolve("pptxgenjs", { paths: [p] });
    } catch (_) { /* next */ }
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
    if (i === 0 && s.type !== "cover") {
      console.warn("Note: slides[0].type is not cover; the first slide is usually the cover");
    }
  });
  return true;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.template) fail("Missing --template <template id or path>, e.g. default/executive");
  if (!args.content) fail("Missing --content <content.json path>");
  if (!args.out) fail("Missing --out <output .pptx path>");

  // 1. Template directory
  const tplDir = resolveTemplateDir(args.template);
  if (!tplDir) fail(`Template not found: ${args.template} (run scripts/list_templates.py first to see available templates)`);

  // 2. gen_ppt.js must exist
  const genPath = path.join(tplDir, "gen_ppt.js");
  if (!fs.existsSync(genPath)) {
    fail(`Template ${args.template} has only spec.md and no gen_ppt.js — write a pptxgenjs script following ${path.join(tplDir, "spec.md")}, or add a gen_ppt.js to this template first`);
  }

  // 3. Resolve pptxgenjs; self-restart with NODE_PATH when the template dir cannot resolve it
  const pptx = resolvePptxgenjs([path.join(tplDir, "node_modules")]);
  if (!pptx) {
    fail("Cannot find pptxgenjs. Install it: npm install pptxgenjs (in the current directory or the skill root), or set NODE_PATH to a node_modules containing pptxgenjs");
  }
  let okFromTpl = false;
  try { require.resolve("pptxgenjs", { paths: [tplDir] }); okFromTpl = true; } catch (_) {}
  if (!okFromTpl) {
    const nodeModulesDir = path.dirname(path.dirname(pptx)); // .../node_modules
    const r = spawnSync(process.argv[0], [__filename, ...process.argv.slice(2)], {
      stdio: "inherit",
      env: Object.assign({}, process.env, { NODE_PATH: [nodeModulesDir, process.env.NODE_PATH].filter(Boolean).join(path.delimiter) }),
    });
    process.exit(r.status == null ? 1 : r.status);
  }

  // 4. content JSON
  let content;
  try {
    content = JSON.parse(fs.readFileSync(path.resolve(args.content), "utf8"));
  } catch (e) {
    fail(`Failed to read/parse content: ${e.message}`);
  }
  validateContent(content);

  // 5. meta (optional; read only for reference / supported type checking)
  const metaPath = path.join(tplDir, "meta.json");
  if (fs.existsSync(metaPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      const supported = meta.supported_slide_types || [];
      if (supported.length) {
        const unsupported = content.slides
          .map((s, i) => [i + 1, s.type])
          .filter(([, t]) => !supported.includes(t));
        if (unsupported.length) {
          console.warn(`WARNING: slide(s) ${unsupported.map(([i, t]) => `#${i} ("${t}")`).join(", ")} use a type that template "${meta.id || args.template}" does not implement; each one renders as a plain content page and loses its intended layout. Use an implemented type (${supported.join(", ")}) or restructure the page — see references/page-selection.md.`);
        }
      }
    } catch (_) { /* invalid meta does not block rendering */ }
  }

  // 6. Call the template
  const mod = require(genPath);
  if (typeof mod.createPresentation !== "function") {
    fail(`Template gen_ppt.js does not export createPresentation(content, options): ${genPath}`);
  }
  const outAbs = path.resolve(args.out);
  const contentDir = path.dirname(path.resolve(args.content));
  Promise.resolve(mod.createPresentation(content, { output: outAbs, contentDir }))
    .then((result) => {
      const out = result || outAbs;
      if (!fs.existsSync(out)) fail(`Generation finished but the output file does not exist: ${out}`);
      console.log(`OK generated: ${out} (template: ${args.template}, ${content.slides.length} slides)`);
    })
    .catch((e) => fail(`createPresentation failed: ${e && e.stack ? e.stack.split("\n").slice(0, 6).join("\n") : e}`));
}

main();
