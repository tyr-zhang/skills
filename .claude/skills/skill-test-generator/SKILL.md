---
name: skill-test-generator
description: Generate a test-cases.json skeleton for a skill by analyzing its description and trigger-words, then producing 4-6 "should trigger" prompts (with paraphrases and edge cases) and 4-6 "should NOT trigger" prompts (adjacent scenarios). Use whenever the user says "生成 test/生成测试用例/test case 生成/为 skill 生成测试/生成 eval cases", needs test cases for skill-evaluator, or wants to bootstrap a skill's eval suite. Do NOT use for running evals (use skill-evaluator) or for validating skill structure (use skill-validator).
metadata:
  pattern: inversion
  interaction: multi-turn
  author: skills-master
  version: 1.0.0
trigger-words: "生成+test、生成+测试用例、test+case+生成、为+skill+生成+测试、生成+eval+cases"
---

# Skill Test Generator

Generate a test-cases.json skeleton for a skill, for use with skill-evaluator. Inversion pattern: ask about edge scenarios first, then generate.

## Important

- **Generate a skeleton, not the final version**: the generated test cases are for the user to adjust; perfect coverage is not guaranteed
- **Do not touch the skill under test**: only read its SKILL.md; do not modify it
- **After generating, suggest**: have the user run the generated test cases with skill-evaluator

## Workflow

### Step 1 — Load the skill under test

Ask the user for the path of the skill to generate test cases for. Use the Read tool to read its SKILL.md and extract:
- `name`
- `description`
- `trigger-words`

### Step 2 — Interview about edge scenarios

Based on description + trigger-words, confirm with the user (one question at a time):

1. **What are this skill's core trigger scenarios?** (the basis for generating "should trigger" prompts)
2. **Which adjacent scenarios are easy to mis-trigger?** (the basis for generating "should NOT trigger" prompts)
   - If it is an internal skill-master skill: list adjacent skill names (e.g. creator vs refactor vs validator)
   - If it is a standalone skill: ask "what would the user say while expecting a different skill to trigger?"
3. **Are there specific paraphrases to test?** (e.g. mixed Chinese-English, colloquial, formal wording)
4. **How many test cases are needed?** (default 8: 4 should-trigger + 4 should-not-trigger)

Allow the user to say "use the defaults" to skip the interview and generate directly with the heuristics.

### Step 3 — Generate test-cases.json

Call `generate_test_cases.js`:

```bash
node <this-skill-directory>/scripts/generate_test_cases.js <skill-path> [--count <n>] [--output <path>]
```

The script heuristically generates based on the skill's description + trigger-words:
- Extract keywords from trigger-words and construct "should trigger" prompts
- Extract negative boundaries from the description's "Do NOT use for" and construct "should NOT trigger" prompts
- If there are no negative boundaries, use generic adjacent scenarios (e.g. the trigger-words of internal skill-master skills such as "验证/重构/评估")

After generating, present it to the user:

```json
[
  {
    "prompt": "帮我创建一个技能，让 Claude 能正确使用我们内部的计费库",
    "expected_trigger": true,
    "assertion": "Should trigger skill-creator and start a semi-structured interview"
  },
  ...
]
```

### Step 4 — Suggest next steps

> test-cases.json has been generated. Suggestions:
> 1. Review and adjust the prompts (add your own business scenarios)
> 2. Run this set of test cases with skill-evaluator to verify the trigger rate
> 3. If triggering is inaccurate, optimize with skill-description-optimizer

## Heuristic generation rules

**Should-trigger prompt generation** (4 prompts):
1. Core scenario: `<trigger-word phrase 1>` + business context
2. Paraphrase: `<trigger-word phrase 2>` or colloquial wording
3. English trigger (if trigger-words contain English)
4. Edge scenario: contains a trigger word but the wording is vague

**Should-NOT-trigger prompt generation** (4 prompts):
1-4. Extract X from the description's "Do NOT use for X" and construct "prompts that should trigger X"
   - If there are no negative boundaries, use generic adjacent scenarios:
     - "验证这个 skill 合不合规" (should trigger validator)
     - "重构这个 skill" (should trigger refactor)
     - "评估这个 skill 效果" (should trigger evaluator)
     - "优化这个 skill 的 description" (should trigger optimizer)

## Pitfalls

- **Do not generate only synonymous paraphrases**: the 4 "should trigger" prompts must cover core + colloquial + English + edge, not 4 ways of asking the same thing
- **Should-NOT-trigger prompts must be adjacent scenarios**: do not generate irrelevant prompts like "今天天气"; pick adjacent-skill scenarios that are easy to mis-trigger
- **Do not hardcode assertions**: describe the expected behavior in natural language and let Claude judge
- **Let the user adjust after generation**: the heuristics are imperfect; the user knows the business scenarios best

## References

- `../../references/eval-methodology.md` — test prompt writing essentials + test-cases.json format
