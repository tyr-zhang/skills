# Skill Selection Report Template

Use only when the user asks to archive the report. Write location: the current workspace, filename `skill-scout-report-<topic>-<YYYYMMDD>.md`.

```markdown
# Skill Selection Report: <requirement topic>

> Date: <YYYY-MM-DD> · Requirement: <the user's original requirement in one sentence> · Data sources: S1 SkillHub / S2 GitHub / S3 knot / S4 local (mark the reason for any source not covered)

## 1. Candidate Overview

| Candidate | Source | Popularity | Audit | Five quality dimensions | Conclusion |
|---|---|---|---|---|---|
| <name> | <source+link> | <installs/stars/download_count> | PASS / P1 / P0 | <one line across the five dimensions> | Adopt directly / Adopt after modification / Reference and build your own / Reject |

## 2. Key Candidate Details

### <candidate name> (<source>)

- **Function**: <one sentence>
- **Security audit**: P0 <none/evidence> · P1 <none/evidence> · P2 <none/evidence>
- **Structure validation**: <passed / list of issues>
- **Five quality dimensions**: trigger accuracy <high/medium/low + one-line reason> · instruction clarity <…> · boundary coverage <…> · token efficiency <…> · maintainability <…>
- **Fit with the requirement**: <one paragraph>

## 3. Recommendation and Rationale

<recommended conclusion + criteria comparison: audit / quality / fit>

## 4. Follow-Up Actions

- [ ] <e.g. install <name> into ~/.workbuddy/skills/; takes effect in a new session>
- [ ] <e.g. hand off to skill-creator to produce a design based on <name>; modification points: …>

## Appendix: Search Log

- Keywords: <keywords in Chinese and English>
- Hit count per source: S1 <n> · S2 <n> · S3 <n> · S4 <n>
- Sources not covered and why: <e.g. knot MCP not connected>
```
