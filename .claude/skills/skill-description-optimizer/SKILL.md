---
name: skill-description-optimizer
description: Optimize a skill's description field to fix under-triggering (skill doesn't load when it should) or over-triggering (skill loads on irrelevant queries). Diagnoses via trigger test, generates 3 candidate descriptions, benchmarks each against the test set, and helps the user pick the best. Use whenever the user says "优化 description/优化描述/技能不触发/skill 不触发/触发不准/under-trigger/over-trigger", reports that a skill isn't triggering correctly, or wants to improve a skill's triggering accuracy. Do NOT use for rewriting SKILL.md body content (use skill-refactor).
metadata:
  pattern: pipeline
  steps: "4"
  author: skills-master
  version: 1.0.0
trigger-words: "优化+description、优化+描述、技能+不触发、skill+不触发、触发+不准、under-trigger、over-trigger"
---

# Skill Description Optimizer

Optimize a skill's description field to fix inaccurate triggering. Pipeline pattern: 4 steps with regression verification.

## Important

- **Description only**: do not touch the SKILL.md body content (that is skill-refactor's job)
- **3 candidates, pick the best**: do not rewrite directly; generate 3 candidates + run the test to pick the best
- **Regression verification**: after a candidate is selected, run the full trigger test once more to confirm
- **Use the Agent tool for LLM calls**: spawn `general-purpose` subagents to test triggering

## Workflow

### Step 1 — Diagnosis

Ask the user for:
1. The path of the skill under test
2. Trigger test data:
   - 3-5 "should trigger" prompts (scenarios where the user expects the skill to be activated)
   - 3-5 "should NOT trigger" prompts (adjacent scenarios prone to mis-triggering)

If the user declines to provide them, use the built-in generic template in `trigger_test.js` (generates weak-baseline prompts based on the skill name/description).

After generating test-cases.json, run:

```bash
node <this-skill-directory>/scripts/trigger_test.js <skill-path> <test-cases.json>
```

The script outputs "dispatch instructions". Following the instructions, use the Agent tool to spawn `general-purpose` subagents:

- **One subagent per prompt**
- **Subagent prompt template**:
  ```
  You are a clean Claude instance. Multiple skills are available in the current working directory.
  Please handle the following user input:
  <prompt>

  If you think you need to load a skill, use the Read tool to read the corresponding SKILL.md.
  Otherwise answer directly.
  ```
- **Key point**: the subagent does **not** pre-load the skill; give it only a clean environment + user input, and watch whether it "decides" to load that skill
- **Parallelism**: send multiple Agent calls in a single message

Collect results: hit rate (fraction of "should trigger" prompts actually triggered) + false-trigger rate (fraction of "should NOT trigger" prompts actually triggered) + the specific failed prompts.

**Checkpoint**: present the diagnostic report to the user. If hit rate = 1.0 and false-trigger rate = 0, it is already optimal — stop. Otherwise proceed to Step 2.

### Step 2 — Rewriting

Based on the diagnosis, generate **3 candidate descriptions** (different intensities):

- **Candidate A (conservative)**: add only the missing trigger phrases; no pushy wording
- **Candidate B (recommended)**: trigger phrases + pushy wording + moderate negative boundaries
- **Candidate C (aggressive)**: trigger phrases + strong pushy + full negative boundaries + concrete examples

Rewriting rules (see `../../references/writing-guide.md`):
- **under-trigger** (low hit rate):
  - Extract keywords from the failed "should trigger" prompts and add them to the description
  - Add pushy wording: "even without explicitly asking", "甚至不提'创建'二字时也使用"
- **over-trigger** (high false-trigger rate):
  - Extract traits from the failed "should NOT trigger" prompts and add negative boundaries: "Do NOT use for X"
  - Narrow the scope: replace generalized words with concrete scenarios

Call `improve_description.js` to help generate the candidates:

```bash
node <this-skill-directory>/scripts/improve_description.js <skill-path> --diagnosis <diagnosis.json>
```

The script outputs 3 candidate descriptions (for your reference; you write the final full copy).

### Step 3 — Selection

For each candidate (4 total including the original), run the Step 1 trigger test:
- Temporarily write the candidate description into the SKILL.md frontmatter
- Spawn `general-purpose` subagents to run the test set
- Collect hit rate + false-trigger rate
- Restore the original description

**Comparison table**:

| Version | Hit rate | False-trigger rate | Description snippet |
|------|--------|--------|---------|
| Original | 60% | 40% | ... |
| Candidate A | 80% | 20% | ... |
| Candidate B | 100% | 0% | ... |
| Candidate C | 100% | 10% | ... |

Present it to the user for selection. Recommend the candidate with "hit rate = 1.0 and the lowest false-trigger rate".

Once the user has chosen, write it into the SKILL.md frontmatter.

### Step 4 — Regression verification

Run the full trigger test once more with the selected candidate to confirm:
- Hit rate should = 1.0 (or close to it)
- False-trigger rate should be ≤ 10%

If it still falls short, go back to Step 2 and iterate (adjust the candidates based on the new failed prompts).

**Pass criteria**:
- Hit rate ≥ 90% **and** false-trigger rate ≤ 10% → pass
- Otherwise → keep iterating; after at most 3 rounds, recommend human intervention

## Pitfalls

- **Subagents must not pre-load the skill**: what you are testing is "whether the skill gets triggered when a clean user hits the prompt"; pre-loading makes the test inaccurate
- **The 3 candidates must form a gradient**: conservative/recommended/aggressive; otherwise the comparison is meaningless
- **Do not exceed 3 iterations**: still failing after 3 rounds means the description is not the root cause — the SKILL.md content may need refactoring
- **Negative boundaries must be specific**: do not write "Do NOT use for other things"; write "Do NOT use for evaluating (use skill-evaluator)"
- **Do not overdo the pushy wording**: excessive pushiness causes over-triggering

## References

- `../../references/writing-guide.md` — how to write descriptions + fixes for under/over-trigger
- `../../references/eval-methodology.md` — trigger test methodology + variance analysis
