---
name: skill-refactor
description: Refactor an existing skill by analyzing its structure, identifying improvement opportunities (over-length, missing progressive disclosure, pattern mismatch, duplicated instructions, misplaced files), and proposing a structured refactor plan for user confirmation before execution. Use whenever the user says "重构技能/重构 skill/拆分 SKILL.md/拆分技能/优化技能结构/合并 skill", feels a skill has grown unwieldy, or wants to apply the five design patterns to reorganize an existing skill. Do NOT use for creating new skills (use skill-creator) or for description optimization (use skill-description-optimizer).
metadata:
  pattern: pipeline
  steps: "3"
  author: skills-master
  version: 1.0.0
trigger-words: "重构+技能、重构+skill、拆分+SKILL.md、拆分+技能、优化+技能+结构、合并+skill"
---

# Skill Refactor

Refactor an existing skill: analyze structure → produce a suggestion report → execute after user confirmation. Pipeline pattern, 3 steps.

## Important

- **Does not create from 0**: that is skill-creator's job
- **Does not modify description**: that is skill-description-optimizer's job (frontmatter optimization is suggested only, never executed)
- **No automatic backup**: relies on git; the user commits themselves before refactoring
- **Report first, execute later**: never modifies files without confirmation

## Workflow

### Step 1 — Structure Analysis

Ask the user for the directory path of the skill to refactor. Invoke:

```bash
node <this-skill-dir>/scripts/analyze_structure.js <skill-dir>
```

The script runs 5 categories of threshold checks (see `../../references/refactor-recipes.md` for details):

| Scenario | Trigger threshold                                             |
|------|------------------------------------------------------------|
| Over-length split | SKILL.md >300 lines **or** >3000 words                             |
| Progressive disclosure refactor | Any section >100 lines                                           |
| Pattern application | metadata.pattern missing **or** mismatched with the actual content                           |
| Duplicate instruction merge | The same instruction appears in ≥3 sections                                       |
| Directory structure fix | scripts/ contains .md **or** assets/ contains .md **or** references/ contains .js |
| frontmatter optimization | description lacks a "when to use" part (**not handled**; recommend the optimizer)                  |

### Step 2 — Produce the Refactor Suggestion Report

The script outputs JSON; present it to the user in the following format:

```
## Refactor Suggestion Report: my-skill

**Stats**: 612 lines / 4800 words / 8 sections

### Suggested Refactor Items

1. **[Over-length split]** SKILL.md is 612 lines, over the 500-line limit
   - Impact: references/api-spec.md (300 lines) + references/gotchas.md (150 lines) to be split out
   - Strategy: keep summary + pointer in the main file; see references/refactor-recipes.md recipe 1 for details
   - Risk: internal reference paths need updating

2. **[Pattern application]** metadata.pattern missing; detected as reviewer
   - Impact: add metadata.pattern: reviewer to frontmatter
   - Strategy: adjust the workflow sections to the Reviewer skeleton
   - Risk: low

3. **[Directory structure fix]** scripts/ contains README.md
   - Impact: move scripts/README.md → references/scripts-guide.md
   - Strategy: move the file + update references
   - Risk: low

### Items Not Handled

- **[frontmatter optimization]** description lacks a "when to use" part
  → recommend handling with skill-description-optimizer
```

### Step 3 — Confirm and Execute Item by Item

Ask the user **item by item** whether to execute (never select all at once):

```
Which items to execute?
1. [Over-length split] (y/n)
2. [Pattern application] (y/n)
3. [Directory structure fix] (y/n)
```

After the user confirms, execute the confirmed items:
1. Create references/ files (split the corresponding sections out of SKILL.md)
2. Modify the SKILL.md main file (replace with summary + pointer)
3. Adjust frontmatter metadata.pattern
4. Move files + update reference paths

After execution, **recommend** the user run `skill-validator` to verify structural compliance.

## Pitfalls

- **Don't split too finely**: references/ files should also stay under 300 lines; if over, split further or add a table of contents
- **Pointers must be explicit**: in the main file write "see `../../references/<topic>.md` for details", not "see the reference docs"
- **Keep 3-5 key points in the summary**: so Claude can still do the work without reading the reference
- **Confirm pattern application**: the detected pattern may be inaccurate; have the user confirm
- **No frontmatter optimization**: that is the optimizer's responsibility; refactor only points out the problem

## References

- `../../references/refactor-recipes.md` — 5 categories of refactor recipes + before/after examples
- `../../references/patterns.md` — skeletons of the five design patterns (used for pattern application)
