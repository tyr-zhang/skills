#!/usr/bin/env python3
"""List all available pptx-writer templates.

Usage:
    python scripts/list_templates.py            # table output
    python scripts/list_templates.py --json     # JSON output (for programmatic consumption)
"""

import argparse
import json
from pathlib import Path

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"


def load_all():
    items = []
    if not TEMPLATES_DIR.is_dir():
        return items
    for meta_path in sorted(TEMPLATES_DIR.rglob("meta.json")):
        rel = meta_path.parent.relative_to(TEMPLATES_DIR)
        if any(p.startswith("_") for p in rel.parts):
            continue
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            meta = {"id": rel.name, "name": f"<meta.json parse failed: {rel}>"}
        d = meta_path.parent
        items.append({
            "id": meta.get("id", rel.name),
            "rel_path": str(rel),
            "name": meta.get("name", ""),
            "version": meta.get("version", ""),
            "priority": meta.get("priority", 50),
            "description": meta.get("description", ""),
            "tags": meta.get("tags", []),
            "industry": meta.get("industry", []),
            "supported_slide_types": meta.get("supported_slide_types", []),
            "has_gen_ppt": (d / "gen_ppt.js").exists(),
            "has_spec": (d / "spec.md").exists(),
            "has_examples": (d / "examples").is_dir(),
            "updated": meta.get("updated", ""),
        })
    items.sort(key=lambda x: (-x["priority"], x["rel_path"]))
    return items


def main():
    ap = argparse.ArgumentParser(description="List all pptx-writer templates")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()

    items = load_all()
    if args.json:
        print(json.dumps(items, ensure_ascii=False, indent=2))
        return

    if not items:
        print(f"templates/ directory is empty or does not exist: {TEMPLATES_DIR}")
        return

    W = (26, 34, 8, 5, 4, 5, 9)
    header = f"{'ID(rel_path)':<{W[0]}} {'NAME':<{W[1]}} {'VERSION':<{W[2]}} {'PRI':>{W[3]}} {'GEN':>{W[4]}} {'SPEC':>{W[5]}} {'TYPES':>{W[6]}}"
    print(header)
    print("-" * len(header))
    for it in items:
        types = ",".join(it["supported_slide_types"])
        if len(types) > W[6]:
            types = types[: W[6] - 1] + "…"
        name = it["name"][: W[1] - 1]
        print(f"{it['rel_path']:<{W[0]}} {name:<{W[1]}} {it['version']:<{W[2]}} "
              f"{it['priority']:>{W[3]}} {'Y' if it['has_gen_ppt'] else '-':>{W[4]}} "
              f"{'Y' if it['has_spec'] else '-':>{W[5]}} {types:>{W[6]}}")
    print(f"\n{len(items)} templates total. Details: python scripts/select_template.py \"<description>\"")


if __name__ == "__main__":
    main()
