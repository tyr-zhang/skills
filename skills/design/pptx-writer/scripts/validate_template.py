#!/usr/bin/env python3
"""pptx-writer template validity check.

Usage:
    python scripts/validate_template.py templates/default/executive
    python scripts/validate_template.py --all              # validate all templates
    python scripts/validate_template.py --all --node-path /path/to/node_modules

Issue levels:
    [P0] Blocking — validation fails, the template cannot be used
    [P1] Impacts quality — usable but should be fixed soon
    [P2] Suggested improvement
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parent.parent
TEMPLATES_DIR = SKILL_ROOT / "templates"

REQUIRED_FIELDS = ["id", "name", "version", "description"]
RECOMMENDED_FIELDS = ["tags", "industry", "mood", "color_scheme", "typography",
                      "layout", "supported_slide_types", "priority", "updated"]
KNOWN_SLIDE_TYPES = {
    "cover", "agenda", "section", "content", "two_column", "three_column",
    "data", "kpi", "timeline", "team", "comparison", "chart", "quote",
    "image_text", "full_image", "diagram", "poster", "closing",
}
SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$")
HEX_RE = re.compile(r"^[0-9A-Fa-f]{6}$")


def node_cmd():
    return os.environ.get("PPTX_NODE", "node")


def node_modules_candidates(extra):
    cands = []
    if extra:
        cands.append(extra)
    if os.environ.get("NODE_PATH"):
        cands.extend(os.environ["NODE_PATH"].split(os.pathsep))
    cands += [str(SKILL_ROOT / "node_modules"), os.path.join(os.path.expanduser("~"), "node_modules")]
    return [c for c in cands if c and Path(c).is_dir()]


def validate(dirpath: Path, node_path=None) -> int:
    """Returns the number of P0 issues."""
    p0 = p1 = p2 = 0
    rid = str(dirpath.relative_to(SKILL_ROOT)) if dirpath.is_relative_to(SKILL_ROOT) else str(dirpath)

    def issue(level, msg):
        nonlocal p0, p1, p2
        if level == "P0":
            p0 += 1
        elif level == "P1":
            p1 += 1
        else:
            p2 += 1
        print(f"  [{level}] {msg}")

    print(f"Validating template: {rid}")
    if not dirpath.is_dir():
        issue("P0", f"Directory not found: {dirpath}")
        return p0

    # --- meta.json ---
    meta_path = dirpath / "meta.json"
    meta = None
    if not meta_path.exists():
        issue("P0", "Missing meta.json (template discovery and matching depend on it)")
    else:
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError) as e:
            issue("P0", f"meta.json parse failed: {e}")
        if isinstance(meta, dict):
            for f in REQUIRED_FIELDS:
                if not meta.get(f):
                    issue("P0", f"meta.json missing required field: {f}")
            for f in RECOMMENDED_FIELDS:
                if f not in meta:
                    issue("P1", f"meta.json missing recommended field: {f} (affects auto-matching/maintainability)")
            if meta.get("id") and meta.get("id") != dirpath.name:
                issue("P1", f"meta.id ({meta['id']}) does not match directory name ({dirpath.name})")
            if meta.get("version") and not SEMVER_RE.match(str(meta["version"])):
                issue("P1", f"version is not valid semver: {meta['version']}")
            cs = meta.get("color_scheme")
            if isinstance(cs, dict):
                for k, v in cs.items():
                    if not (isinstance(v, str) and HEX_RE.match(v)):
                        issue("P1", f"color_scheme.{k} = {v!r} is not a 6-digit bare hex color (no # prefix allowed)")
            types = meta.get("supported_slide_types")
            if isinstance(types, list):
                unknown = [t for t in types if t not in KNOWN_SLIDE_TYPES]
                if unknown:
                    issue("P1", f"supported_slide_types contains unknown slide types: {unknown} (known: {sorted(KNOWN_SLIDE_TYPES)})")

    # --- spec.md / gen_ppt.js: at least one ---
    has_spec = (dirpath / "spec.md").exists()
    has_gen = (dirpath / "gen_ppt.js").exists()
    if not has_spec and not has_gen:
        issue("P0", "spec.md and gen_ppt.js: at least one is required (either one; both recommended)")
    elif has_spec and not has_gen:
        issue("P2", "Only spec.md present (the model has to write code from the spec each time, which is slower; adding gen_ppt.js is recommended)")
    elif has_gen and not has_spec:
        issue("P2", "Only gen_ppt.js present (missing a human-readable spec; adding spec.md is recommended)")

    # --- gen_ppt.js checks ---
    if has_gen:
        gen_path = dirpath / "gen_ppt.js"
        # 1) syntax check
        r = subprocess.run([node_cmd(), "--check", str(gen_path)],
                           capture_output=True, text=True)
        if r.returncode != 0:
            err_lines = (r.stderr or r.stdout or "unknown error").strip().splitlines()
            issue("P0", "gen_ppt.js syntax error: " + (err_lines[-1] if err_lines else "unknown"))
        else:
            # 2) loadable + export contract check
            probe = (
                "const m = require(" + json.dumps(str(gen_path)) + ");"
                "if (typeof m.createPresentation !== 'function')"
                " { console.error('NO_EXPORT'); process.exit(2); }"
                "console.log('OK');"
            )
            env = dict(os.environ)
            cands = node_modules_candidates(node_path)
            if cands:
                env["NODE_PATH"] = os.pathsep.join(cands + ([env["NODE_PATH"]] if env.get("NODE_PATH") else []))
            r2 = subprocess.run([node_cmd(), "-e", probe], capture_output=True, text=True, env=env)
            if r2.returncode == 2 or "NO_EXPORT" in (r2.stderr or "") + (r2.stdout or ""):
                issue("P0", "gen_ppt.js does not export a createPresentation(content, options) function")
            elif r2.returncode != 0:
                err = (r2.stderr or "").strip().splitlines()
                issue("P1", f"gen_ppt.js failed to load (pptxgenjs may be missing; try --node-path pointing at node_modules): {err[-1] if err else r2.stderr}")
            # 3) export keyword check (guards against an unexported internal function)
            src = gen_path.read_text(encoding="utf-8")
            if "module.exports" not in src:
                issue("P0", "gen_ppt.js is missing a module.exports statement")

    # --- examples recommended ---
    if not (dirpath / "examples").is_dir():
        issue("P2", "Missing examples/ directory (recommended: put a sample content.json there for regression testing)")

    status = "PASS" if p0 == 0 else "FAIL"
    print(f"  => {status}  (P0: {p0}  P1: {p1}  P2: {p2})\n")
    return p0


def main():
    ap = argparse.ArgumentParser(description="pptx-writer template validity check")
    ap.add_argument("targets", nargs="*", help="template directory paths")
    ap.add_argument("--all", action="store_true", help="validate all templates under templates/")
    ap.add_argument("--node-path", help="path to a node_modules containing pptxgenjs (for the load test)")
    args = ap.parse_args()

    dirs = []
    if args.all:
        if not TEMPLATES_DIR.is_dir():
            print(f"templates/ directory not found: {TEMPLATES_DIR}")
            sys.exit(1)
        dirs = sorted(d for d in TEMPLATES_DIR.rglob("*") if d.is_dir() and (d / "meta.json").exists())
    for t in args.targets:
        dirs.append(Path(t).resolve())
    if not dirs:
        ap.error("Pass template directory paths, or use --all to validate everything")

    total_p0 = 0
    for d in dirs:
        total_p0 += validate(d, args.node_path)

    if total_p0:
        print(f"{total_p0} P0 issue(s) found; the template(s) cannot be used.")
        sys.exit(1)
    print("All validations passed.")


if __name__ == "__main__":
    main()
