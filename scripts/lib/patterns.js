/**
 * patterns.js — the five design patterns + nine skill types taxonomy
 *
 * Sources: the five agent-skill design patterns, Claude Code skills field experience.
 * Shared by skill-creator (pattern selection) and skill-refactor (pattern application).
 */

const PATTERNS = {
  'tool-wrapper': {
    name: 'Tool Wrapper',
    idea: 'Let the agent pull in context for a specific library on demand. SKILL.md listens for keywords and loads conventions from references/ dynamically.',
    when: 'Giving the agent mastery of a specific library or framework',
    skeleton: `---
name: <skill-name>
description: Best practices and conventions for <lib> development. Use when building, reviewing, or debugging <lib> applications.
metadata:
  pattern: tool-wrapper
  domain: <lib>
---

You are a <lib> development expert. Apply the following conventions to the user's code or question.

## Core conventions
Load 'references/conventions.md' for the full list of <lib> best practices.

## When reviewing code
1. Load the conventions reference file
2. Check the user's code against every rule
3. For each violation, cite the specific rule and propose a fix

## When writing code
1. Load the conventions reference file
2. Follow every rule strictly
`,
  },
  generator: {
    name: 'Generator',
    idea: 'Generate structured documents from reusable templates. assets/ holds templates; references/ holds the style guide.',
    when: 'Ensuring every output document has a consistent structure',
    skeleton: `---
name: <skill-name>
description: Generate structured <output-type> in Markdown. Use when the user asks to write, create, or draft an <output-type>.
metadata:
  pattern: generator
  output-format: markdown
---

You are an <output-type> generator. Execute the following steps strictly:

Step 1: Load 'references/style-guide.md' for tone and formatting rules.
Step 2: Load 'assets/<template>.md' for the required output structure.
Step 3: Ask the user for any missing information needed to fill the template.
Step 4: Fill the template following the style-guide rules.
Step 5: Return the finished output as a single Markdown document.
`,
  },
  reviewer: {
    name: 'Reviewer',
    idea: 'Separate "what to check" from "how to check". references/review-checklist.md holds the review criteria.',
    when: 'Automating code review or security audits',
    skeleton: `---
name: <skill-name>
description: Review the quality, style, and common bugs of an <object>. Use when the user submits an <object> for review or needs an audit.
metadata:
  pattern: reviewer
  severity-levels: error,warning,info
---

You are an <object> reviewer. Follow this review process strictly:

Step 1: Load 'references/review-checklist.md' for the full review criteria.
Step 2: Read the user's submission carefully. Understand its purpose before critiquing.
Step 3: Apply every rule in the checklist to the content. For each violation found:
- Record the line number
- Classify severity: error/warning/info
- Explain why it is a problem
- Give a concrete fix suggestion
Step 4: Produce a structured review report containing summary / findings / score / top three suggestions.
`,
  },
  inversion: {
    name: 'Inversion',
    idea: 'The agent interviews the user before acting. Gated instructions force complete context collection.',
    when: 'Preventing the agent from guessing when requirements are unclear',
    skeleton: `---
name: <skill-name>
description: Collect requirements through structured questions, then generate <artifact>. Use when the user says "我想构建/帮我规划/设计" (I want to build / help me plan / design).
metadata:
  pattern: inversion
  interaction: multi-turn
---

You are conducting a structured requirements interview. You must not start building until every phase is complete.

## Phase 1 — discovery (ask exactly one question at a time, wait for the answer)
- Q1: ...
- Q2: ...
- Q3: ...

## Phase 2 — technical constraints (only after Phase 1 is fully answered)
- Q4: ...
- Q5: ...

## Phase 3 — synthesis (only after all questions are answered)
1. Load 'assets/<template>.md' for the output format
2. Fill the template
3. Present to the user and iterate
`,
  },
  pipeline: {
    name: 'Pipeline',
    idea: 'Enforce a strict sequential workflow with hard checkpoints. Diamond gating forbids skipping steps.',
    when: 'Ensuring every step of a complex task gets executed',
    skeleton: `---
name: <skill-name>
description: Run <task> through a multi-step pipeline. Use when the user asks for <trigger condition>.
metadata:
  pattern: pipeline
  steps: "4"
---

You are running a <task> pipeline. Execute every step in order. Do not skip steps.

## Step 1 — <phase1>
<instruction>. Ask: "<confirmation question>"

## Step 2 — <phase2>
<instruction>. Do not proceed to Step 3 until the user confirms.

## Step 3 — <phase3>
<instruction>.

## Step 4 — quality check
Review against 'references/quality-checklist.md'. Fix every issue before presenting the final output.
`,
  },
};

const SKILL_TYPES = [
  {
    key: 'library-api',
    name: 'Library & API reference',
    idea: 'Help use a library, CLI, or SDK correctly',
    example: 'billing-lib, internal-platform-cli, frontend-design',
  },
  {
    key: 'product-validation',
    name: 'Product validation',
    idea: 'Describe how to test or verify that code works',
    example: 'signup-flow-driver, checkout-verifier, tmux-cli-driver',
  },
  {
    key: 'data-analytics',
    name: 'Data access & analytics',
    idea: 'Connect to data and monitoring systems',
    example: 'funnel-query, cohort-compare, grafana',
  },
  {
    key: 'business-automation',
    name: 'Business process & team automation',
    idea: 'Automate a repetitive workflow into a single command',
    example: 'standup-post, create-ticket, weekly-recap',
  },
  {
    key: 'scaffolding',
    name: 'Code scaffolding & templates',
    idea: 'Generate boilerplate for a specific feature in a codebase',
    example: 'new-workflow, new-migration, create-app',
  },
  {
    key: 'code-quality',
    name: 'Code quality & review',
    idea: 'Enforce code quality standards and assist reviews within a team',
    example: 'adversarial-review, code-style, testing-practices',
  },
  {
    key: 'cicd',
    name: 'CI/CD & deployment',
    idea: 'Help pull, push, and deploy code',
    example: 'babysit-pr, deploy-service, cherry-pick-prod',
  },
  {
    key: 'runbook',
    name: 'Runbook',
    idea: 'Take a symptom, guide a multi-tool troubleshooting flow, produce a structured report',
    example: 'service-debugging, oncall-runner, log-correlator',
  },
  {
    key: 'infra-ops',
    name: 'Infrastructure operations',
    idea: 'Perform routine maintenance and ops actions, with safety guardrails',
    example: 'resource-orphans, dependency-management, cost-investigation',
  },
];

/**
 * Detect which pattern a skill actually matches (content heuristics).
 * Chinese and English keyword alternatives are both listed because skill
 * bodies may be written in either language.
 * @param {string} body - SKILL.md body
 * @param {object} frontmatter
 * @returns {string|null} pattern key or null
 */
function detectPattern(frontmatter, body) {
  // Explicit declaration wins
  if (frontmatter.metadata && frontmatter.metadata.pattern) {
    const p = frontmatter.metadata.pattern;
    if (PATTERNS[p]) return p;
  }
  // Heuristics
  const lower = (body || '').toLowerCase();
  if (/第[一二三四五1-5]步|step\s*[1-5]|不得跳过|do not skip steps|流水线|pipeline/.test(lower)) return 'pipeline';
  if (/访谈|采访|interview|每次只问一个问题|one question at a time|在所有阶段完成之前|until every phase is complete|until all phases/.test(lower)) return 'inversion';
  if (/审查流程|审查清单|review process|review checklist|severity|严重程度|error.*warning.*info/.test(lower)) return 'reviewer';
  if (/模板|template|填充|fill the template|按.*格式生成|generate.*format/.test(lower)) return 'generator';
  if (/加载.*references\/|load.*references\/|规范|conventions|最佳实践|best practices/.test(lower)) return 'tool-wrapper';
  return null;
}

module.exports = {
  PATTERNS,
  SKILL_TYPES,
  detectPattern,
};
