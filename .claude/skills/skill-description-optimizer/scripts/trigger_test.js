#!/usr/bin/env node
/**
 * trigger_test.js — generate trigger test dispatch instructions
 *
 * Input: skill-path + test-cases.json
 * Output: a dispatch-instruction checklist (for Claude to execute; it does not run the LLM itself)
 *
 * Usage: node trigger_test.js <skill-path> <test-cases.json>
 *
 * Difference from run_eval.js:
 * - run_eval: subagents pre-load the skill, testing "the output quality of Claude with the skill loaded"
 * - trigger_test: subagents do not pre-load, testing "whether a clean Claude proactively triggers the skill"
 */

const fs = require('fs');
const path = require('path');
const { buildTriggerTestInstructions } = require('../../../../scripts/lib/llm_runner');

function generateFallbackCases(skill) {
  // Weak-baseline template for when the user declines to provide test cases
  const name = skill.name || 'skill';
  const desc = skill.frontmatter && skill.frontmatter.description ? String(skill.frontmatter.description) : '';
  return [
    { prompt: `帮我用 ${name} 处理一下`, expected_trigger: true },
    { prompt: `调用 ${name}`, expected_trigger: true },
    { prompt: `今天天气怎么样`, expected_trigger: false },
    { prompt: `讲个笑话`, expected_trigger: false },
  ];
}

function main() {
  const [skillPath, testCasesPath] = process.argv.slice(2);
  if (!skillPath) {
    console.error('Usage: node trigger_test.js <skill-path> [test-cases.json]');
    process.exit(1);
  }

  const absSkillPath = path.resolve(skillPath);
  if (!fs.existsSync(absSkillPath)) {
    console.error(`✗ skill file not found: ${absSkillPath}`);
    process.exit(1);
  }

  // Load skill metadata (used for the fallback)
  const { loadSkill } = require('../../../../scripts/lib/skill_io');
  const skill = loadSkill(path.dirname(absSkillPath));

  let testCases;
  if (testCasesPath && fs.existsSync(testCasesPath)) {
    testCases = JSON.parse(fs.readFileSync(testCasesPath, 'utf8'));
  } else {
    console.error('⚠ No test-cases.json provided; using the built-in weak-baseline template (limited effectiveness; user-provided cases are recommended)');
    testCases = generateFallbackCases(skill);
  }

  if (!Array.isArray(testCases) || testCases.length === 0) {
    console.error('✗ test cases must be a non-empty array');
    process.exit(1);
  }

  const instructions = buildTriggerTestInstructions(absSkillPath, testCases);

  console.log(instructions);

  const outFile = path.join(process.cwd(), '.trigger-test-instructions.md');
  fs.writeFileSync(outFile, instructions);
  console.error(`\n→ Dispatch instructions written to ${outFile}`);
  console.error(`→ Following the instructions, use the Agent tool to spawn ${testCases.length} general-purpose subagents`);
  console.error(`→ Key point: subagents do not pre-load the skill; just watch whether they proactively Read the SKILL.md`);
}

main();
