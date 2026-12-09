#!/usr/bin/env node
/**
 * pptx-writer sample generator — one command, every template, ready-to-open .pptx samples.
 *
 * Usage:
 *   node scripts/generate_samples.js                          # all templates, basic sample deck
 *   node scripts/generate_samples.js --variant both           # basic + gallery decks for every template
 *   node scripts/generate_samples.js --template default/executive
 *   node scripts/generate_samples.js --template fusionbank --variant gallery
 *   node scripts/generate_samples.js --out-dir /tmp/samples --clean
 *
 * For each template it renders the bundled example content (templates/<tpl>/examples/)
 * through the unified render entry (scripts/render_template.js), so what you get is
 * exactly what end users would get. One child process per deck: a bad template fails
 * that deck only — the run continues, and a summary plus the exit code tells you what
 * to fix.
 *
 * Options:
 *   --variant basic|gallery|both   which example deck to render (default: basic = sample-content.json)
 *   --template <id or path>        only this template (rel path like default/executive, or bare meta id)
 *   --out-dir <dir>                where the .pptx files go (default: <skill root>/output/samples)
 *   --clean                        delete existing *.pptx in the out dir first
 *
 * Exit code: 0 = every requested deck rendered; 1 = at least one failed (or no templates found).
 */

"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const SKILL_ROOT = path.resolve(__dirname, "..");
const TEMPLATES_DIR = path.join(SKILL_ROOT, "templates");
const SCRIPT_DIR = __dirname;

const VARIANTS = {
  basic: { file: "examples/sample-content.json", suffix: "" },
  gallery: { file: "examples/sample-content-gallery.json", suffix: "_gallery" },
};

function fail(msg) {
  console.error("generate_samples: " + msg);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { variant: "basic", template: null, outDir: null, clean: false, _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--variant") args.variant = argv[++i];
    else if (a === "--template" || a === "-t") args.template = argv[++i];
    else if (a === "--out-dir" || a === "--out" || a === "-o") args.outDir = argv[++i];
    else if (a === "--clean") args.clean = true;
    else args._.push(a);
  }
  return args;
}

/** Collect every template directory (gen_ppt.js), skipping _-prefixed dirs and examples/. */
function listTemplates() {
  const found = [];
  if (!fs.existsSync(TEMPLATES_DIR)) fail(`templates/ directory not found: ${TEMPLATES_DIR}`);
  const walk = (dir, rel) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name.startsWith("_") || e.name === "examples") continue;
      const full = path.join(dir, e.name);
      const relPath = rel ? `${rel}/${e.name}` : e.name;
      if (fs.existsSync(path.join(full, "gen_ppt.js"))) {
        let meta = {};
        const metaP = path.join(full, "meta.json");
        if (fs.existsSync(metaP)) {
          try { meta = JSON.parse(fs.readFileSync(metaP, "utf8")); } catch (_) { /* render step will surface it */ }
        }
        found.push({ relPath, meta });
      } else {
        // Spec-only group directories may nest real templates one level down.
        walk(full, relPath);
      }
    }
  };
  walk(TEMPLATES_DIR, "");
  found.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return found;
}

/** Same resolution semantics as render_template.js (rel path first, then meta id search). */
function filterTemplates(templates, selector) {
  if (!selector) return templates;
  const exact = templates.filter((t) => t.relPath === selector);
  if (exact.length) return exact;
  const byId = templates.filter((t) => t.meta && t.meta.id === selector);
  if (byId.length) return byId;
  fail(`No template matches "${selector}". Run: python scripts/list_templates.py`);
}

/** Mirror render_template.js's pptxgenjs lookup; fail with its hint when missing. */
function ensureModules(names) {
  const bases = [
    SKILL_ROOT, process.cwd(),
    process.env.HOME || "",
    ...(process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean),
  ];
  const missing = names.filter((n) => {
    for (const b of bases) {
      try { require.resolve(n, { paths: [b] }); return false; } catch (_) { /* next base */ }
    }
    try { require.resolve(n); return false; } catch (_) { return true; }
  });
  if (missing.length) {
    fail(`Cannot resolve ${missing.join(", ")}. Install it: npm install ${missing.join(" ")} (in the current directory or the skill root), or set NODE_PATH to a node_modules containing ${missing.join(", ")}`);
  }
}

function requestedVariants(variantArg) {
  if (variantArg === "both") return ["basic", "gallery"];
  if (!VARIANTS[variantArg]) {
    fail(`Unknown --variant "${variantArg}" (expected: basic | gallery | both)`);
  }
  return [variantArg];
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const variants = requestedVariants(args.variant);
  const outDir = path.resolve(args.outDir || path.join(SKILL_ROOT, "output", "samples"));

  ensureModules(["pptxgenjs"]);

  let templates = filterTemplates(listTemplates(), args.template);
  if (!templates.length) fail("No templates found under templates/ (each needs a gen_ppt.js)");

  fs.mkdirSync(outDir, { recursive: true });
  if (args.clean) {
    for (const f of fs.readdirSync(outDir)) {
      if (f.endsWith(".pptx")) fs.rmSync(path.join(outDir, f));
    }
  }

  // Expand the full work list up front so progress reads against the real total.
  const jobs = [];
  for (const tpl of templates) {
    for (const v of variants) {
      const sample = path.join(TEMPLATES_DIR, tpl.relPath, VARIANTS[v].file);
      jobs.push({ tpl, variant: v, sample, ok: fs.existsSync(sample) });
    }
  }

  const results = [];
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    const label = `${job.tpl.relPath}${VARIANTS[job.variant].suffix}`;
    const outName = job.tpl.relPath.replace(/\//g, "_") + VARIANTS[job.variant].suffix + ".pptx";
    const outPath = path.join(outDir, outName);
    const tag = `[${i + 1}/${jobs.length}] ${label}`;
    if (!job.ok) {
      console.log(`${tag}  SKIP (no ${VARIANTS[job.variant].file})`);
      results.push({ label, status: "SKIP", detail: "missing example content" });
      continue;
    }
    const started = Date.now();
    const r = spawnSync(process.execPath,
      [path.join(SCRIPT_DIR, "render_template.js"),
       "--template", job.tpl.relPath, "--content", job.sample, "--out", outPath],
      { stdio: ["ignore", "pipe", "pipe"], timeout: 240_000, encoding: "utf8", windowsHide: true });
    const secs = ((Date.now() - started) / 1000).toFixed(1);
    if (r.status === 0 && fs.existsSync(outPath)) {
      console.log(`${tag}  OK (${secs}s) → ${outPath}`);
      results.push({ label, status: "OK", detail: outPath });
    } else {
      const reason = r.error && r.error.code === "ETIMEDOUT"
        ? "timed out after 240s"
        : `exit ${r.status == null ? "?" : r.status}`;
      console.log(`${tag}  FAIL (${reason})`);
      const output = [r.stdout, r.stderr].filter(Boolean).join("\n").trim();
      if (output) {
        const tail = output.split("\n").slice(-12).map((l) => "    " + l).join("\n");
        console.log(tail);
      }
      results.push({ label, status: "FAIL", detail: reason });
    }
  }

  // Summary — the at-a-glance QA result for the whole run.
  const width = Math.max(...results.map((r) => r.label.length));
  console.log("\n" + "-".repeat(width + 30));
  for (const r of results) {
    console.log(`${r.status.padEnd(5)} ${r.label.padEnd(width)}  ${r.detail}`);
  }
  const ok = results.filter((r) => r.status === "OK").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  const skipped = results.filter((r) => r.status === "SKIP").length;
  console.log("-".repeat(width + 30));
  console.log(`${results.length} decks: ${ok} OK, ${failed} FAILED, ${skipped} skipped → ${outDir}`);
  if (failed) process.exit(1);
}

main();
