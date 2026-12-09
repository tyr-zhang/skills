---
name: skill-creator
description: Create new skills from scratch by capturing intent, interviewing the user, writing SKILL.md with proper frontmatter, and scaffolding scripts/references/assets directories. Use whenever the user says "创建技能/创建 skill/新建技能/新建 skill/写一个 SKILL.md/做一个技能/turn this into a skill", wants to package a workflow as a reusable skill, or mentions skill creation even without using the word "create". Do NOT use for evaluating, validating, refactoring, or optimizing an existing skill — those have dedicated skills.
metadata:
  pattern: inversion
  interaction: multi-turn
  author: skills-master
  version: 1.0.0
trigger-words: "创建+技能、创建+skill、新建+技能、新建+skill、写+SKILL.md、做+一个+技能、turn+into+skill"
---

# Skill Creator

Create a new skill from scratch. Semi-structured Inversion pattern: interview you first, then write SKILL.md + the directory skeleton.

## Important

- **Semi-structured**: there is a recommended order, but skipping is allowed. When the user says “赶时间/直接写” (in a hurry / just write it), produce the skeleton quickly
- **Do not invoke other skills**: when done, only **suggest** that the user run skill-evaluator; do not invoke it yourself
- **Produce a complete skeleton**: SKILL.md is always produced; scripts/references/assets are decided by the interview results

## Workflow

### Step 1: Capture intent

If the user says “把这段对话/工作流变成 skill” (turn this conversation/workflow into a skill) — extract from the conversation history: which tools were used, the sequence of steps, corrections the user made, and the input/output formats.

Ask explicitly (one question at a time, waiting for each answer):

1. **What should this skill enable Claude to do?**
2. **What user phrases/context should trigger it?** (collect trigger-words candidates)
3. **Expected output format?** (files/Markdown/JSON/code)
4. **Are test cases needed?**
   - Objectively verifiable output (file transformations, data extraction, code generation, fixed workflows) → **recommend building** test cases
   - Subjective output (writing style, art) → can be skipped
5. **Edge cases: what should it NOT do?** (for the description's negative boundaries)

If the user says “跳过” (skip) or “直接写” (just write it) at any step, move on to Step 3.

### Step 2: Choose a design pattern

Load `../../references/patterns.md` to get the five pattern skeletons. Recommend one based on the intent:

- Teach Claude knowledge of a library → **Tool Wrapper**
- Ensure output documents have a consistent structure → **Generator**
- Automate code review/audits → **Reviewer**
- Prevent blind guessing when requirements are unclear → **Inversion**
- Complex multi-step tasks → **Pipeline**

Explain the recommendation + rationale to the user and ask whether to adopt it. If the user has no preference, go with the recommendation.

### Step 3: Write SKILL.md

Fill it in based on the interview results:

**frontmatter**:
```yaml
---
name: <kebab-case, matching the directory name>
description: <[what it does] + [when to trigger, with Chinese and English phrases] + [pushy wording] + [negative boundaries]>
metadata:
  pattern: <tool-wrapper|generator|reviewer|inversion|pipeline>
  author: <user>
  version: 1.0.0
trigger-words: "<phrase1、phrase2+phrase3>"
---
```

**Body structure** (see `../../references/writing-guide.md`):
- A one-paragraph intro
- An `## Important` section: put the most critical instructions up front
- A `## Workflow` section: step-by-step instructions
- A `## Pitfalls` section: anticipated failure points + the correct approach (keep the section placeholder even if initially empty)
- `## References`: pointing to references/assets

**How to write the description** (key):
- Include concrete trigger phrases (wrap Chinese and English examples in quotes)
- Add pushy wording (“even without explicitly asking”)
- Add negative boundaries (“Do NOT use for X”)

### Step 4: Generate the directory skeleton

Call `generate_skeleton.js` to write it to disk:

```bash
node <this-skill-dir>/scripts/generate_skeleton.js <skill-name> <target-dir> [--pattern <pattern>]
```

The script creates:
```
<target-dir>/<skill-name>/
├── SKILL.md              # fill in with the interview results
├── scripts/              # if the pattern needs it
├── references/           # if content exceeds 500 lines / the pattern needs it
└── assets/               # if the Generator pattern needs templates
```

### Step 5: Suggest next steps

After writing, **proactively suggest** (do not invoke them yourself):

> SKILL.md has been generated. Suggestions:
> 1. Run `skill-validator` to validate structural compliance
> 2. Run `skill-evaluator` with 3-5 test prompts to verify triggering and output quality
> 3. Use `skill-description-optimizer` to optimize the trigger rate (if you notice under/over-triggering)

## Quick mode

When the user says “赶时间/直接写/快速出一个” (in a hurry / just write it / get one out quickly):
1. Ask only “what does this skill do + when should it trigger”
2. Skip pattern selection; default to Tool Wrapper
3. Generate a minimal SKILL.md (frontmatter + intro + workflow placeholder + pitfalls placeholder)
4. Do not create scripts/references/assets (leave them out for the user to add later)

## Pitfalls

- **Don't write a feature description in the description field**: write “if-then trigger conditions”, not “what this skill does”
- **Don't use single characters in trigger-words**: agent-gate filters out single-character short words; use at least 2 characters
- **Don't use reserved prefixes in the name**: names starting with claude/anthropic are rejected by the validator
- **SKILL.md is case-sensitive**: it must be all-uppercase SKILL.md, not skill.md
- **Don't cram too much into SKILL.md**: if it exceeds 500 lines, split it into references/; see `../../references/refactor-recipes.md` for details

## References

- `../../references/patterns.md` — skeletons of the five design patterns
- `../../references/writing-guide.md` — complete SKILL.md writing guide + full frontmatter table
