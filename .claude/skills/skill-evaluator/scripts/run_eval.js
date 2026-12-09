#!/usr/bin/env node
/**
 * run_eval.js — Generate eval dispatch instructions
 *
 * Input: skill-path + test-cases.json
 * Output: dispatch instruction list (for Claude to execute; does not run the LLM itself)
 *
 * Usage: node run_eval.js <skill-path> <test-cases.json>
 */

const fs = require('fs');
const path = require('path');
const { buildEvalInstructions } = require('../../../../scripts/lib/llm_runner');

function main() {
  const [skillPath, testCasesPath] = process.argv.slice(2);
  if (!skillPath || !testCasesPath) {
    console.error('Usage: node run_eval.js <skill-path> <test-cases.json>');
    process.exit(1);
  }
  const absSkillPath = path.resolve(skillPath);
  const absTestCasePath = path.resolve(testCasesPath);

  if (!fs.existsSync(absSkillPath)) {
    console.error(`✗ skill file not found: ${absSkillPath}`);
    process.exit(1);
  }
  if (!fs.existsSync(absTestCasePath)) {
    console.error(`✗ test-cases.json not found: ${absTestCasePath}`);
    process.exit(1);
  }

  const testCases = JSON.parse(fs.readFileSync(absTestCasePath, 'utf8'));
  if (!Array.isArray(testCases) || testCases.length === 0) {
    console.error('✗ test-cases.json must be a non-empty array');
    process.exit(1);
  }

  // Validate each case's fields
  testCases.forEach((tc, i) => {
    if (!tc.prompt) {
      console.error(`✗ case ${i + 1} is missing the prompt field`);
      process.exit(1);
    }
  });

  const instructions = buildEvalInstructions(absSkillPath, testCases);

  // Print the dispatch instructions to stdout
  console.log(instructions);

  // Also write a .eval-instructions.md copy for Claude to read
  const outFile = path.join(process.cwd(), '.eval-instructions.md');
  fs.writeFileSync(outFile, instructions);
  console.error(`\n→ Dispatch instructions written to ${outFile}`);
  console.error(`→ Following the instructions above, use the Agent tool to launch ${testCases.length} general-purpose subagents`);
}

main();
