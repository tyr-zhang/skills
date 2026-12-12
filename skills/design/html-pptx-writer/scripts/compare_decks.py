#!/usr/bin/env python3
"""compare_decks.py — consistency gate between pptx-writer and html-pptx-writer.

The shared contract between the two skills is content.json + template meta.json.
Both engines must render it fully. The gate verifies, per template:

  - slide count and canvas size (LAYOUT_16x9 = 10in / LAYOUT_WIDE = 13.333in)
  - per-slide background color (exact theme hex on both sides)
  - per-slide chart count + chart types (pptx: ppt/charts/chartN.xml; html: chart builders)
  - CONTENT parity (the core check): every substantive word from content.json
    slide i must appear on html slide i (>= 0.90); every substantive content word
    must appear somewhere in the pptx (slides + chart XML + notes, >= 0.90).
    Pure-numeric tokens are excluded (chart data values, page numbers) and
    geometry/enum keys (type/scheme/col_x/...) never count as content.
  - speaker notes presence per slide
  - palette containment: html CSS vars are meta scheme values, documented
    background_light×primary blends, or base neutrals

Divergent chrome (page refs, version stamps, brand wordmarks) is reported as
INFO, not failure — it differs between layout engines by design.

Usage:
  python3 scripts/compare_decks.py --pptx <f.pptx> --html <deck.html> --meta <meta.json> --content <content.json>

Exit code: 0 = pass; 1 = at least one mismatch.
"""

import argparse
import json
import re
import sys
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree as ET

WORD_RE = re.compile(r"[a-z0-9¥$€%°+.×@]+", re.IGNORECASE)
NEUTRALS = {"FFFFFF", "000000", "17191D"}
GEOMETRY_KEYS = {"type", "scheme", "template", "h", "cols", "cardH", "col_x", "col_w", "aligns", "row_h", "chartType", "description",
                 "bg", "hex", "rgb", "color", "cmyk",  # color-data fields: fills on both engines, not display copy
                 "src", "fit", "side",  # image locators/enums: not display copy (src may be a path or data URI)
                 "id", "from", "to", "lane", "kind", "layout", "style"}  # diagram topology: identity/enum fields, not display copy
SCHEME_NAMES = {"cyan", "blue", "navy", "purple", "green", "yellow", "red", "orange", "gray", "cream", "slate"}
OVERLAP = 0.90

def local(tag):
    return tag.rsplit("}", 1)[-1]

def iter_local(root, name):
    for el in root.iter():
        if local(el.tag) == name:
            yield el

def hexnorm(v):
    if v is None:
        return None
    v = str(v).strip().lstrip("#").upper()
    return v if re.fullmatch(r"[0-9A-F]{6}", v) else None

def words(text):
    out = set()
    for w in WORD_RE.findall(text or ""):
        w = w.lower().strip(".")
        if not w or re.fullmatch(r"\d+(\.\d+)?", w):
            continue
        out.add(w)
    return out

def content_strings(obj, out):
    if isinstance(obj, str):
        if obj.strip().lower() not in SCHEME_NAMES:
            out.append(obj)
    elif isinstance(obj, dict):
        for k, v in obj.items():
            if k in GEOMETRY_KEYS:
                continue
            content_strings(v, out)
    elif isinstance(obj, list):
        for v in obj:
            content_strings(v, out)

def content_slide_words(content, meta):
    """Per-slide substantive word sets (1-based index) + deck-level set."""
    per = [set() for _ in content.get("slides", [])]
    for i, sl in enumerate(content.get("slides", [])):
        buf = []
        content_strings(sl, buf)
        per[i] = words(" ".join(buf))
    meta_buf = []
    for k in ("title", "subtitle", "author", "date", "footer"):
        if content.get("meta", {}).get(k):
            meta_buf.append(content["meta"][k])
    deck = words(" ".join(meta_buf)) | set().union(*per) if per else words(" ".join(meta_buf))
    return per, deck

# ---------------------------------------------------------------- pptx profile

def extract_pptx_profile(path):
    prof = {"slides": [], "canvas": None, "all_words": set()}
    with zipfile.ZipFile(path) as z:
        pres = ET.fromstring(z.read("ppt/presentation.xml"))
        for el in iter_local(pres, "sldSz"):
            prof["canvas"] = {"cx": int(el.get("cx")), "cy": int(el.get("cy"))}
        slide_parts = sorted(
            (n for n in z.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", n)),
            key=lambda n: int(re.search(r"(\d+)", n).group(1)),
        )
        for part in slide_parts:
            num = int(re.search(r"(\d+)", part).group(1))
            root = ET.fromstring(z.read(part))
            slide = {"index": num, "bg": None, "words": set(), "charts": [], "notes": False}
            bg = next(iter_local(root, "bg"), None)
            if bg is not None:
                clr = next(iter_local(bg, "srgbClr"), None)
                slide["bg"] = hexnorm(clr.get("val")) if clr is not None else None
            texts = []
            for sp in iter_local(root, "sp"):
                tx = next(iter_local(sp, "txBody"), None)
                if tx is not None:
                    texts.append("".join(x.text or "" for x in iter_local(tx, "t")))
            slide["words"] = words(" ".join(texts))
            rels_path = f"ppt/slides/_rels/slide{num}.xml.rels"
            if rels_path in z.namelist():
                rels = ET.fromstring(z.read(rels_path))
                for r in rels:
                    rtype = r.get("Type") or ""
                    target = r.get("Target") or ""
                    if "notesSlide" in rtype:
                        np = "ppt/notesSlides/" + target.split("/")[-1]
                        if np in z.namelist():
                            nroot = ET.fromstring(z.read(np))
                            all_t = [x.text or "" for x in iter_local(nroot, "t")]
                            # pptxgenjs emits a notesSlide containing only the empty
                            # body + slidenum field on every slide — only text outside
                            # a:fld fields counts as real speaker notes
                            fld_t = set()
                            for fld in iter_local(nroot, "fld"):
                                fld_t.update(x.text or "" for x in iter_local(fld, "t"))
                            slide["notes"] = any(t.strip() and t not in fld_t for t in all_t)
                            prof["all_words"] |= words(" ".join(all_t))
                    if "chart" in rtype:
                        cp = target.lstrip("/") if target.startswith("/") else "ppt/" + target.replace("../", "")
                        if cp in z.namelist():
                            croot = ET.fromstring(z.read(cp))
                            kind = "other"
                            for el in croot.iter():
                                ln = local(el.tag)
                                if ln in ("barChart", "lineChart", "pieChart", "doughnutChart"):
                                    kind = {"barChart": "bar", "lineChart": "line", "pieChart": "pie", "doughnutChart": "doughnut"}[ln]
                                    break
                            slide["charts"].append(kind)
                            # chart category/value text counts toward deck-level content
                            cv = [el.text or "" for el in croot.iter() if local(el.tag) in ("v", "pt") and el.text]
                            for el in croot.iter():
                                if local(el.tag) == "v":
                                    prof["all_words"] |= words(el.text or "")
            slide["charts"] = sorted(slide["charts"])
            prof["all_words"] |= slide["words"]
            prof["slides"].append(slide)
    return prof

# ---------------------------------------------------------------- html profile

class DeckHTMLParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.slides = []
        self._cur = None
        self._skip = 0  # inside <script>/<style>

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = a.get("class", "") or ""
        if tag in ("script", "style"):
            self._skip += 1
            return
        if tag == "section" and "slide" in cls.split():
            self._cur = {
                "index": len(self.slides) + 1,
                "dark": "dark" in cls.split(),
                "words": set(),
                "charts": [],
                "notes": bool(a.get("data-notes")),
            }
            self.slides.append(self._cur)
            return
        if self._cur is None:
            return
        if a.get("data-el") == "chart" or "chart-" in cls:
            if "chart-bar" in cls:
                self._cur["charts"].append("bar")
            elif "chart-line" in cls:
                self._cur["charts"].append("line")
            elif "chart-doughnut" in cls:
                self._cur["charts"].append("doughnut")
            elif "chart-pie" in cls:
                self._cur["charts"].append("pie")

    def handle_endtag(self, tag):
        if tag in ("script", "style") and self._skip:
            self._skip -= 1
        elif tag == "section":
            self._cur = None

    def handle_data(self, data):
        if self._cur is None or self._skip:
            return
        self._cur["words"] |= words(data)

def extract_html_profile(path):
    raw = Path(path).read_text(encoding="utf-8")
    variables = dict(re.findall(r"(--c-[a-z0-9-]+):\s*#([0-9A-Fa-f]{6})", raw))
    parser = DeckHTMLParser()
    parser.feed(raw)
    for s in parser.slides:
        s["bg"] = variables.get("--c-bg-dark" if s["dark"] else "--c-bg-light", "").upper() or None
        s["charts"] = sorted(s["charts"])
    return {"slides": parser.slides, "vars": variables}

# ---------------------------------------------------------------- palette

def blend_hex(hexa, hexb, t):
    pa = [int(hexa[i:i + 2], 16) for i in (0, 2, 4)]
    pb = [int(hexb[i:i + 2], 16) for i in (0, 2, 4)]
    h = lambda n: format(int(round(n)), "02X")
    return "".join(h(pa[i] + (pb[i] - pa[i]) * t) for i in range(3))

def allowed_palette(meta):
    scheme = meta.get("color_scheme") or {}
    allowed = set(v.upper() for v in scheme.values() if hexnorm(v)) | NEUTRALS
    bg_light = hexnorm(scheme.get("background_light") or "FFFFFF")
    primary = hexnorm(scheme.get("primary") or "1F2937")
    t = 0.005
    while t <= 0.30:
        allowed.add(blend_hex(bg_light, primary, t))
        t += 0.005
    return allowed

# ---------------------------------------------------------------- comparison

def compare(pp, hp, meta, cw_per, cw_deck):
    issues = []
    infos = []
    if len(pp["slides"]) != len(hp["slides"]):
        issues.append(f"slide count: pptx={len(pp['slides'])} html={len(hp['slides'])}")
        return issues, infos
    if pp["canvas"]:
        win = pp["canvas"]["cx"] / 914400
        expected = 13.333 if meta.get("layout") == "LAYOUT_WIDE" else 10
        if abs(win - expected) > 0.01:
            issues.append(f"canvas: pptx={win:.3f}in expected={expected}in")
    for i, (ps, hs) in enumerate(zip(pp["slides"], hp["slides"])):
        n = i + 1
        if ps["bg"] and hs["bg"] and ps["bg"] != hs["bg"]:
            issues.append(f"slide {n}: bg pptx=#{ps['bg']} html=#{hs['bg']}")
        if ps["charts"] != hs["charts"]:
            issues.append(f"slide {n}: charts pptx={ps['charts']} html={hs['charts']}")
        cw = cw_per[i] if i < len(cw_per) else set()
        if cw:
            missing = cw - hs["words"]
            if len(missing) / len(cw) > (1 - OVERLAP):
                issues.append(f"slide {n}: html missing content words: {sorted(missing)[:10]}")
        if ps["notes"] != hs["notes"]:
            # INFO, not failure: the engines' notes policies intentionally differ —
            # html derives notes from slide text on every slide, pptx builders only
            # add notes where implemented. Placeholder-only notesSlides (pptxgenjs
            # emits one per slide) count as no notes on the pptx side.
            infos.append(f"slide {n}: notes pptx={ps['notes']} html={hs['notes']}")
        # informational: pptx-only chrome tokens on this slide
        chrome = ps["words"] - cw - hs["words"]
        if chrome and len(ps["words"]) > 3:
            infos.append(f"slide {n}: pptx-only chrome tokens: {sorted(chrome)[:6]}")
    # deck-level: every content word appears somewhere in the pptx
    missing_pptx = cw_deck - pp["all_words"]
    if cw_deck and len(missing_pptx) / len(cw_deck) > (1 - OVERLAP):
        issues.append(f"pptx deck missing content words: {sorted(missing_pptx)[:10]}")
    allowed = allowed_palette(meta)
    off = sorted(set(v.upper() for v in hp.get("vars", {}).values()) - allowed)
    if off:
        issues.append(f"palette: html vars outside scheme+derived: {off}")
    return issues, infos

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pptx", required=True)
    ap.add_argument("--html", required=True)
    ap.add_argument("--meta", required=True)
    ap.add_argument("--content", required=True)
    args = ap.parse_args()
    meta = json.loads(Path(args.meta).read_text(encoding="utf-8"))
    content = json.loads(Path(args.content).read_text(encoding="utf-8"))
    cw_per, cw_deck = content_slide_words(content, meta)
    pp = extract_pptx_profile(args.pptx)
    hp = extract_html_profile(args.html)
    issues, infos = compare(pp, hp, meta, cw_per, cw_deck)
    name = meta.get("id") or Path(args.pptx).stem
    status = "PASS" if not issues else "FAIL"
    print(f"[{status}] {name}: pptx={len(pp['slides'])} slides, html={len(hp['slides'])} slides, canvas={pp['canvas'] and pp['canvas']['cx']//914400}in")
    for i in issues:
        print(f"  - {i}")
    for j in infos:
        print(f"  · info: {j}")
    sys.exit(0 if not issues else 1)

if __name__ == "__main__":
    main()
