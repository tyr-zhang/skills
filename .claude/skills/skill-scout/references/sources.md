# Data Source Inventory and Access Methods

skill-scout's four data sources (S1-S4). The GitHub repository list is maintained here: add or remove repositories by editing only this file, not SKILL.md.

## S1 · skills.sh / SkillHub

SkillHub (`https://lightmake.site`) is the primary search source; its semantic search supports both Chinese and English:

```bash
# Search (returns JSON; the results array contains slug/name/description/score/homepage/installs/downloads/stars)
curl -s "https://lightmake.site/api/v1/search?q=<URL-encoded query>&limit=10"

# Download
curl -L -o "$TMPDIR/skill.zip" "https://lightmake.site/api/v1/download?slug=<slug>"
# Pin a version
curl -L -o "$TMPDIR/skill.zip" "https://lightmake.site/api/v1/download?slug=<slug>&version=<version>"

# Browse categories / top charts / details
curl -s "https://lightmake.site/api/v1/categories"
curl -s "https://lightmake.site/api/skills?category=developer-tools&sortBy=score&order=desc&page=1&pageSize=10"
curl -s "https://lightmake.site/api/skills/top"
curl -s "https://lightmake.site/api/v1/skills/<slug>"
```

Note: files inside the zip have no wrapper directory; extract into a named subdirectory `mkdir -p <dir>/<slug> && unzip -o skill.zip -d <dir>/<slug>`.

**Fallback**: when SkillHub is unavailable, fall back to `npx skills find <query>`; results look like `vercel-labs/agent-skills@vercel-react-best-practices`.

## S2 · GitHub Skill Repositories

Default repository list (ordered by trustworthiness):

| Repository | Description |
|---|---|
| `anthropics/skills` | Anthropic official highlights (docx/pptx/xlsx, skill-creator, mcp-builder, etc.) |
| `vercel-labs/skills` | Official vercel (find-skills, etc.) |
| `vercel-labs/agent-skills` | Official vercel (react best practices, etc.) |
| `microsoft/azure-skills` | Microsoft official Azure series |
| `mattpocock/skills` | High-rated personal (code-review, domain-modeling, etc.) |

Access patterns:

```bash
# List the repository's skills directory (subject to rate limiting: 60 requests/hour anonymous)
curl -s "https://api.github.com/repos/<owner>/<repo>/contents/skills"

# For known skill paths, prefer fetching raw directly (does not count against the API quota)
curl -s "https://raw.githubusercontent.com/<owner>/<repo>/main/skills/<skill>/SKILL.md"

# Or shallow-clone the whole repository (gets everything at once; good for comparing multiple skills)
git clone --depth 1 https://github.com/<owner>/<repo> /tmp/<repo>
```

Search strategy: match on repository name/skill name first, then fetch the frontmatter description for semantic comparison; try keywords in both Chinese and English.

The skills.sh leaderboard page (`https://www.skills.sh/`) can serve as a popularity reference: All Time / Trending / Hot charts.

## S3 · knot Internal Market (MCP)

Prerequisite: probe with `mcp__knot__health_check` (no arguments); if it fails, skip this source and mark "internal market not covered".

```text
mcp__knot__search_skills:
  keyword: search keyword (fuzzy-matches name and description)
  category: "" all / "official" official / "managed" managed by me / "starred" starred by me / "security" security-certified
  order_by: "download_count" by download count / "created_at" by time
  page_num / page_size: pagination, page_size max 100
  tag_ids: filter by tag IDs, comma-separated (use mcp__knot__list_tags to list all tags)

mcp__knot__get_skill_download_url:
  skill_id: the id from the search results (string)
  → returns a download link; curl to download, run file to determine the type, then extract
```

Key result fields: `id` / `display_name` / `description` / `creator` / `download_count` / `security_scan_status` / `tags` / `hash` / `version` / `can_download`. `security_scan_status: passed` is the platform's scan verdict and serves as an auxiliary signal; it does not exempt the skill from the local audit.

Field-test log (2026-09-10): health_check passed; the query 「pdf」 matched 179 skills. First live run (query 「ppt」, 202 hits): knot id=8 yunliangxue/pptx is a **byte-for-byte mirror** of the official pptx from anthropics/skills (differing only by an added .knot/metadata.json), confirmed by diff after download; knot download URLs are signed, time-limited links on mirrors.tencent.com, and the zip contains a wrapper directory (skills/<creator>/<skill-name>/).

## S4 · Local

```bash
# Local skill marketplace (checked first for deduplication; installs use cp -r, leaving originals untouched)
ls ~/.workbuddy/skills-marketplace/skills

# Installed skills (deduplication + "a similar skill already exists" hint)
ls ~/.workbuddy/skills
```

Matching method: directory names plus each SKILL.md's frontmatter name/description. On a hit, mark the candidate brief with "already present locally" to avoid duplicate installation.
