---
name: skill-validator
description: Validate a skill's structural compliance — check frontmatter required fields, kebab-case naming, SKILL.md size limits, trigger-words syntax, references/assets link integrity, and best-practice conventions. Use whenever the user says "验证技能/验证 skill/检查技能合规/lint skill/检查 frontmatter/检查 SKILL.md", wants to lint a skill before publishing, or needs to verify a skill meets marketplace standards. Do NOT use for running LLM-based evals (use skill-evaluator) or for fixing found issues (use skill-refactor).
metadata:
  pattern: reviewer
  severity-levels: error,warning,info
  author: skills-master
  version: 1.0.0
trigger-words: "验证+技能、验证+skill、检查+技能+合规、lint+skill、检查+frontmatter、检查+SKILL.md"
---

# Skill Validator

Review a skill's structural compliance and output a report graded by severity.

## Critical

- **Do not modify skill content**: validate only, never edit (use skill-refactor for edits)
- **22 rules in 3 severity levels**: error (must fix) / warning (should fix) / info (consider)
- **trigger-words is a hard requirement**: this marketplace's agent-gate does not accept skills without trigger-words configured

## Review Process

### Step 1: Load the skill under review

Ask the user for the directory path of the skill to validate. If the user only gives a name, search the working directories `.codebuddy/skills/`, `.agent/skills/`, and this plugin's directory.

### Step 2: Run quick_validate.js

```bash
node <this-skill-dir>/../../scripts/lib/skill_io.js # dependency note only; actually invoke the script below
node <this-skill-dir>/scripts/quick_validate.js <skill-dir>
```

The script outputs a JSON structure:
```json
{
  "skill": "my-skill",
  "dir": "/path/to/my-skill",
  "passed": false,
  "summary": { "error": 1, "warning": 2, "info": 3 },
  "findings": [
    {
      "level": "error",
      "rule": 3,
      "message": "name field 'MySkill' does not match directory name 'my-skill'",
      "fix": "Change the frontmatter name to 'my-skill'"
    }
  ]
}
```

### Step 3: Produce the review report

Present it to the user in the format below:

```
## Review Report: my-skill

**Overall**: ✗ Failed (1 error / 2 warning / 3 info)

### error (must fix)
- [Rule 3] name field 'MySkill' does not match directory name 'my-skill'
  → Fix: Change the frontmatter name to 'my-skill'

### warning (should fix)
- [Rule 9] SKILL.md body is 612 lines, exceeding the recommended 500-line limit
  → Fix: Consider splitting into references/, see references/refactor-recipes.md for details
- ...

### info (consider)
- [Rule 19] Suggest adding a Gotchas section
  → Rationale: Gotchas are the most informative part of a Skill
```

### Step 4: Suggest next actions

- Has errors → "Please fix the errors and re-validate. skill-refactor can help with restructuring."
- Warnings only → "Consider addressing the warnings to improve quality. skill-refactor can split automatically."
- Info only → "Structure is solid; consider adopting the info suggestions."
- All passing → "✓ All 22 rules pass; ready to publish."

## Lightweight Mode

When the user says "快速检查" or "只查 frontmatter", use `lint_frontmatter.js` to run only rules 1-8, 16, 17, 20, 21 (frontmatter-related), skipping file-system checks.

```bash
node <this-skill-dir>/scripts/lint_frontmatter.js <skill-dir>
```

## Rule List

The full 22 rules are defined in `scripts/quick_validate.js`. Refer to `../../references/writing-guide.md` for a detailed explanation of each rule.

## Gotchas

- **Case sensitivity**: SKILL.md must be all uppercase; skill.md/Skill.md are both invalid
- **trigger-words is a hard requirement in this marketplace**: official Claude Code does not require it, but the agent-gate of the marketplace this expert lives in does not accept skills without trigger-words configured
- **Reserved name prefixes**: names starting with `claude` or `anthropic` are reserved and not allowed
