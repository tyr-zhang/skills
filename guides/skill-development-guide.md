# Skill Development Guide

A standardized 7-stage lifecycle for developing skills in this repository. Distilled from Anthropic's skill authoring best practices, the `skill-creator` workflow, and the TDD-for-skills approach (baseline-test agents before and after writing the skill).

The core principle: **if you didn't watch an agent fail without the skill, you don't know whether the skill teaches the right thing.**

---

## Stage 1 — Intake

Decide whether this should be a skill at all.

| Situation | Right home |
|-----------|-----------|
| Repeatable workflow with trigger scenarios, judgment, or multi-step process | **Skill** |
| Rule that applies to every task in one project | Project `CLAUDE.md` entry |
| Rule that applies to every task everywhere | Global `~/.claude/CLAUDE.md` |
| Deterministic transformation enforceable with a script | Script only — a thin skill may wrap it |
| One-off solution, or a standard documented elsewhere | Nothing |

Don't create a skill when: it solves a problem you hit once, it restates well-known practice, or regex/validation could enforce it mechanically.

Capture before moving on:

1. What should the skill enable Claude to do?
2. When should it trigger — the exact phrases a user would type?
3. Inputs and outputs (formats, examples)?
4. Success criteria — how will you know it worked?

## Stage 2 — Baseline test (RED)

Before writing anything, watch a fresh agent fail without the skill:

1. Write 2–3 pressure scenarios based on the trigger phrases from Intake.
2. Run each in a **fresh subagent** with no access to the skill (realistic prompt, realistic context).
3. Record exactly how it fails: wrong approach, missed steps, rationalizations — verbatim where possible.

These recorded failures are the specification. The skill's job is to make exactly these failures go away.

Skip this stage only for trivially mechanical skills (a single script invocation with fixed steps).

## Stage 3 — Scaffold

```bash
scripts/new_skill.sh <name>
```

This creates `<name>/SKILL.md` from the template with TODO markers. Naming rules are enforced by the script — see the rules tables below.

## Stage 4 — Draft

Fill in the template. Writing rules:

**Voice and content**
- Imperative voice, second person allowed. Not a domain tutorial — assume Claude can figure out general things; capture only what is non-obvious and proven.
- Keep the body ≤500 lines (target ~150). Push detail out:
  - Long reference material → `references/*.md`, linked from SKILL.md, **one level deep only**
  - Runnable automation → `scripts/`
  - Static files (templates, fonts, schemas) → `assets/`

**Degrees of freedom** — be explicit about how much judgment the agent has:

| Freedom | When | How to write it |
|---------|------|-----------------|
| Low | Mechanical, deterministic steps | Exact scripts, fixed commands, strict output format |
| Medium | A preferred path with acceptable variation | Workflow steps + "or equivalent" alternatives |
| High | Judgment calls | Principles, heuristics, examples — not steps |

**Complex tasks get workflows with feedback loops.** If output quality is checkable, write a validate-then-fix cycle into the steps (run the check, on failure fix and re-run, bounded attempts).

**The description is the trigger.** Formula: *what it does + when to use, with concrete user phrases.*

Bad:

> Helps with documents.

Vague — no capability, no triggers, no cues. Claude can't match it to a request.

Good:

> Extracts text and tables from PDF files, fills PDF forms, merges documents. Use when the user mentions PDFs, .pdf files, form filling, or asks to extract or combine content from PDF documents.

Frontmatter rules are summarized in the tables below and enforced by the validator.

## Stage 5 — Verify (GREEN)

1. Re-run the exact Stage 2 scenarios in a fresh subagent **with** the skill available.
2. The agent should now comply. Record the evidence.
3. If it still fails or rationalizes: close the loophole in the skill (add the missing rule, sharpen the wording) and re-verify. Repeat until compliance or until you conclude the scenario isn't worth covering.
4. Test the description too: ask a fresh subagent a trigger phrase and confirm it picks the skill.

## Stage 6 — Validate

```bash
scripts/validate_skills.sh <name>
```

Exit 0 required — CI runs the same command on every push. Errors block; warnings are listed for you to judge (body length, TODO remnants, broken links, non-executable scripts).

## Stage 7 — Review & publish

1. Walk `guides/review-checklist.md` item by item.
2. Commit the skill directory.
3. Install:

```bash
scripts/install.sh        # symlink all repo skills into ~/.claude/skills/
```

4. Use it in real work. When you notice the skill is wrong or missing a case, fix it here and re-install — the repo stays the source of truth.

---

## Rules tables

**Naming** (enforced: `new_skill.sh` on create, validator on every run)

| Rule | Value |
|------|-------|
| Format | lowercase letters/digits, single hyphens between segments |
| Length | 1–64 chars |
| Style | action-oriented, gerund preferred: `processing-pdfs`, `writing-prds` |
| Constraint | directory name must equal frontmatter `name` |

**Description**

| Rule | Value |
|------|-------|
| Length | ≤1024 chars |
| Person | third person ("Extracts…", not "I will extract…") |
| Content | what it does + when to use + concrete trigger phrases |
| Anti-pattern | vague capabilities ("helps with data"), no trigger cues, restating the name |

**Body**

| Rule | Value |
|------|-------|
| Hard limit | 500 lines (validator warning) |
| Target | ~150 lines |
| References | one level deep, all links resolve |
| Placeholders | no TODO/FIXME at publish time |

---

*Sources distilled for this guide: Anthropic's skill authoring best practices and the local `skill-creator` / `writing-skills` skills (`~/.claude/skills/skill-creator`, `~/.claude/skills/writing-skills`) — consult them for deeper background.*
