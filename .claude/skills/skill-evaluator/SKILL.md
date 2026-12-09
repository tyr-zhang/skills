---
name: skill-evaluator
description: Evaluate a skill by running a set of test prompts against Claude-with-skill-loaded, collecting outputs, computing quantitative metrics (trigger rate, token count, turn count, assertion pass rate), and generating a comparison report. Use whenever the user says "评估技能/评估 skill/跑 eval/跑 benchmark/benchmark skill/测试技能效果/对比 skill", wants to benchmark a skill's performance, or needs to measure whether a skill triggers and produces quality output. Do NOT use for structural linting (use skill-validator) or for optimizing descriptions (use skill-description-optimizer).
metadata:
  pattern: pipeline
  steps: "4"
  author: skills-master
  version: 1.0.0
trigger-words: "评估+技能、评估+skill、跑+eval、跑+benchmark、benchmark+skill、测试+技能+效果、对比+skill"
---

# Skill Evaluator

Run evals to measure a skill's trigger rate and output quality. Pipeline mode, 4 steps with checkpoints.

## Important

- **Use the Agent tool for LLM calls**: spin up `general-purpose` subagents (not fork — a clean context is required)
- **Inject the skill path into the subagent prompt**: have the subagent Read SKILL.md first, then handle the test prompt
- **Parallelize**: send multiple Agent calls in a single message, launching N subagents at once
- **Never modify the skill's content**: evaluate only, make no changes

## Workflow

### Step 1 — Prepare test cases

Ask the user for:
1. The path of the skill under test
2. The path to test-cases.json (if the user doesn't have one, guide them through writing it)

**test-cases.json format** (see `../../references/eval-methodology.md` for details):
```json
[
  { "prompt": "...", "expected_trigger": true, "assertion": "..." },
  { "prompt": "...", "expected_trigger": false }
]
```

Writing guidelines:
- 3-5 should-trigger cases (including edge scenarios)
- 3-5 should-NOT-trigger cases (choose adjacent scenarios that are easy to mis-trigger on)
- Write assertions in natural language (Claude judges them itself)
- Include paraphrases to test trigger robustness

**Checkpoint**: present the test cases to the user for confirmation. Do not proceed to Step 2 until the user confirms.

### Step 2 — Run the eval

Call `run_eval.js` to generate the dispatch instructions:

```bash
node <this-skill-directory>/scripts/run_eval.js <skill-path> <test-cases.json>
```

The script outputs a "dispatch instruction list" (it does not run the LLM itself). You (Claude) follow those instructions and use the Agent tool to spin up subagents:

- **One `general-purpose` subagent per test case**
- **Subagent prompt template**:
  ```
  You are an independent Claude instance. Do the following first:
  1. Use the Read tool to read <skill-path> and load that skill
  2. Follow that skill's instructions to handle the user input below
  3. Output the complete response
  
  User input: <prompt>
  ```
- **Parallelize**: send multiple Agent calls in a single message (run_in_background: true)
- **Collect**: each subagent's output, whether it Read SKILL.md (= whether it triggered), and the output length

### Step 3 — Aggregate metrics

After collecting all subagent outputs, write them to a temporary JSON file, then call:

```bash
node <this-skill-directory>/scripts/aggregate_benchmark.js <results.json>
```

The script computes (see `../../references/eval-methodology.md` for details):
- Hit rate (recall) = correct_triggers / total_should_trigger
- False positive rate (FPR) = wrong_triggers / total_should_not_trigger
- Assertion pass rate = passed / total_with_assertion
- Average token/turn counts

### Step 4 — Generate the report

```bash
node <this-skill-directory>/scripts/generate_report.js <results.json> [--baseline <baseline.json>]
```

It outputs a Markdown report:
- An overall metrics table
- Detailed results for each test case
- Failure case analysis (missed triggers / false triggers / failed assertions)
- A comparison table if a baseline is provided

**Optional HTML visualization**: there is a static HTML template under `eval-viewer/` that you can fill with data to produce an interactive report.

## Benchmark comparison mode

When the user says "对比/比较" (compare), run two or more skill versions:
1. Run the same set of test cases on each version
2. Aggregate the metrics for each version separately
3. `generate_report.js --baseline <old.json>` outputs the comparison table

**Variance analysis**: for important decisions (choosing the final version), run each case N≥3 times and look at the mean + standard deviation.

## Pitfalls

- **Subagents must be general-purpose**: fork inherits the parent session's bias, so measurements are unreliable
- **A single run is not reliable**: LLMs are stochastic; for important evals, run N≥3 times and compare means
- **Don't make test cases too similar**: 3 "should-trigger" cases that are all paraphrases of the same intent are not representative; include edge scenarios
- **Don't hardcode assertions**: use natural language and let Claude judge; no regexes

## Reference

- `../../references/eval-methodology.md` — eval design principles + metric definitions + variance analysis
