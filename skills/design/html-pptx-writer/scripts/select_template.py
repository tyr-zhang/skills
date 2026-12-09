#!/usr/bin/env python3
"""pptx-writer template selector: scores every template under templates/ against a user
description and outputs the Top-K candidates.

Usage:
    python scripts/select_template.py "Q3 corporate banking review, for the board" [-k 5]
    python scripts/select_template.py "fintech pitch dark professional" -k 3

Scoring formula (design doc section 3.2):
    score = 0.4 * industry_match + 0.25 * mood_match + 0.2 * tag_overlap
          + 0.1 * priority_norm + 0.05 * recency
    Plus an explicit name-match bonus (+0.5 when the template id/name appears in the
    query, simulating "explicitly specified" with highest priority).

When a feature class cannot be extracted, that component takes the neutral value 0.5,
so that a uniformly reduced field does not cause mis-ranking.
"""

import argparse
import json
import re
import sys
from datetime import date, datetime
from pathlib import Path

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"

# ---------------------------------------------------------------------------
# Keyword dictionaries (bilingual Chinese/English, substring matching; a hit
# counts toward the corresponding feature). Chinese entries are kept verbatim:
# they are used to match user input and must not be translated.
# ---------------------------------------------------------------------------

INDUSTRY_KEYWORDS = {
    "finance": ["金融", "银行", "bank", "financ", "fintech", "基金", "证券", "保险",
                "投资", "贷款", "对公", "理财", "财富", "aum", "支付", "交易"],
    "healthcare": ["医疗", "健康", "health", "medical", "医院", "医药", "药企", "clinic", "biotech"],
    "education": ["教育", "培训", "education", "training", "课程", "学校", "教学", "学员", "lecture"],
    "tech": ["科技", "技术", "tech", "saas", "软件", "互联网", "ai", "人工智能", "云计算",
             "平台", "开发", "架构", "digital", "数字化", "产品"],
    "retail": ["零售", "电商", "retail", "消费", "商品", "电商运营", "marketing", "品牌营销"],
    "energy": ["能源", "电力", "energy", "新能源", "光伏", "储能", "碳"],
    "manufacturing": ["制造", "工厂", "manufactur", "供应链", "工业", "物流"],
    "government": ["政务", "政府", "government", "监管", "合规", "政策"],
}

MOOD_KEYWORDS = {
    "professional": ["专业", "正式", "professional", "formal", "严谨", "商务", "business"],
    "trustworthy": ["可信", "稳重", "trust", "可靠", "稳健"],
    "modern": ["现代", "modern", "时尚", "年轻", "科技感"],
    "energetic": ["激情", "活力", "energetic", "bold", "大胆", "冲击力"],
    "calm": ["平和", "克制", "calm", "极简", "minimal", "clean", "干净"],
    "visionary": ["愿景", "vision", "未来", "战略", "战略规划", "宏大"],
    "analytical": ["分析", "analytical", "数据", "理性", "严谨分析"],
}

SCENARIO_KEYWORDS = {
    "pitch": ["融资", "路演", "pitch", "投资人", "bp", "商业计划", "产品发布", "launch", "startup"],
    "report": ["报告", "汇报", "report", "季度", "年度", "回顾", "总结", "数据分析", "复盘"],
    "executive": ["董事会", "高管", "管理层", "board", "executive", "决策", "战略汇报", "经营分析"],
    "training": ["培训", "课件", "training", "教学", "分享", "宣讲"],
    "minimal": ["简单", "快速", "极简", "minimal", "通用", "随便", "clean"],
    "dark": ["深色", "暗色", "dark", "黑底", "高级感"],
    "light": ["浅色", "light", "白底", "明亮"],
    "corporate": ["企业", "公司", "corporate", "对内", "内部"],
}

KNOWN_SLIDE_TYPES = {
    "cover", "agenda", "section", "content", "two_column", "three_column",
    "data", "kpi", "timeline", "team", "comparison", "quote", "closing",
}

# ---------------------------------------------------------------------------


def load_all_metas(templates_dir: Path = TEMPLATES_DIR):
    """Recursively collect every directory under templates/ that contains a meta.json
    (supports both <brand>/ and <group>/<id>/ two-level layouts)."""
    metas = []
    if not templates_dir.is_dir():
        return metas
    for meta_path in sorted(templates_dir.rglob("meta.json")):
        # Skip underscore-prefixed directories such as _registry
        if any(p.startswith("_") for p in meta_path.relative_to(templates_dir).parts):
            continue
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError) as e:
            print(f"warn: failed to parse {meta_path}: {e}", file=sys.stderr)
            continue
        meta["_path"] = str(meta_path.parent)
        meta["_rel"] = str(meta_path.parent.relative_to(templates_dir))
        metas.append(meta)
    return metas


def _hits(text: str, keywords) -> set:
    found = set()
    for kw in keywords:
        if kw in text:
            found.add(kw)
    return found


def extract_features(text: str) -> dict:
    """Extract industry / mood / scenario features from the description text
    (Chinese/English substring matching)."""
    t = text.lower()
    industry, mood, scenario = set(), set(), set()
    for cat, kws in INDUSTRY_KEYWORDS.items():
        if _hits(t, kws):
            industry.add(cat)
    for cat, kws in MOOD_KEYWORDS.items():
        if _hits(t, kws):
            mood.add(cat)
    for cat, kws in SCENARIO_KEYWORDS.items():
        if _hits(t, kws):
            scenario.add(cat)
    return {"industry": industry, "mood": mood, "scenario": scenario}


def _norm_set_match(extracted: set, declared) -> float:
    """If extracted is non-empty: hit ratio; if empty: neutral 0.5. A missing declared
    set is treated as empty."""
    if not extracted:
        return 0.5
    declared = set(declared or [])
    return len(extracted & declared) / len(extracted)


def _recency(meta: dict) -> float:
    updated = meta.get("updated")
    if not updated:
        return 0.5
    try:
        d = date.fromisoformat(str(updated)[:10])
    except ValueError:
        return 0.5
    days = (date.today() - d).days
    return 1.0 / (1.0 + days / 180.0)  # half-life: 180 days


def score(meta: dict, features: dict, query: str) -> tuple:
    industry_match = _norm_set_match(features["industry"], meta.get("industry"))
    mood_match = _norm_set_match(features["mood"], meta.get("mood"))
    tag_overlap = _norm_set_match(features["scenario"], meta.get("tags"))
    priority_norm = float(meta.get("priority", 50)) / 100.0
    recency = _recency(meta)

    score_val = (0.4 * industry_match + 0.25 * mood_match + 0.2 * tag_overlap
                 + 0.1 * priority_norm + 0.05 * recency)

    # Explicit name match: template id or name appears verbatim in the query → treated as "explicitly specified"
    explicit = False
    q = query.lower()
    if meta.get("id", "").lower() in q and meta["id"]:
        explicit = True
    elif meta.get("name", "").lower() in q and len(meta.get("name", "")) > 3:
        explicit = True
    if explicit:
        score_val += 0.5

    breakdown = {
        "industry_match": round(industry_match, 3),
        "mood_match": round(mood_match, 3),
        "tag_overlap": round(tag_overlap, 3),
        "priority": round(priority_norm, 3),
        "recency": round(recency, 3),
        "explicit_name_match": explicit,
    }
    return score_val, breakdown


def select(query: str, top_k: int = 5):
    metas = load_all_metas()
    if not metas:
        return []
    features = extract_features(query)
    scored = []
    for m in metas:
        s, breakdown = score(m, features, query)
        scored.append((s, breakdown, m))
    scored.sort(key=lambda x: x[0], reverse=True)
    results = []
    for s, breakdown, m in scored[:top_k]:
        results.append({
            "id": m.get("id"),
            "rel_path": m["_rel"],
            "path": m["_path"],
            "name": m.get("name"),
            "version": m.get("version"),
            "description": m.get("description"),
            "score": round(s, 4),
            "breakdown": breakdown,
            "has_gen_ppt": (Path(m["_path"]) / "gen_ppt.js").exists(),
            "has_spec": (Path(m["_path"]) / "spec.md").exists(),
            "supported_slide_types": m.get("supported_slide_types", []),
        })
    return results


def main():
    ap = argparse.ArgumentParser(description="pptx-writer template selector")
    ap.add_argument("query", nargs="*", help="user description / outline / topic")
    ap.add_argument("-k", "--top-k", type=int, default=5)
    ap.add_argument("--compact", action="store_true", help="one compact line per result")
    args = ap.parse_args()

    query = " ".join(args.query).strip()
    if not query:
        ap.error("Please provide a description, e.g.: select_template.py \"Q3 corporate banking review for the board\"")

    results = select(query, args.top_k)
    if not results:
        print(json.dumps({"error": "no templates found under templates/"}, ensure_ascii=False))
        sys.exit(1)

    if args.compact:
        for r in results:
            print(f"{r['score']:>7.4f}  {r['rel_path']:<28} {r['name']}  (gen:{'Y' if r['has_gen_ppt'] else 'N'} spec:{'Y' if r['has_spec'] else 'N'})")
    else:
        print(json.dumps(results, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
