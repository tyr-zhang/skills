/**
 * llm_runner.js — agent dispatch instruction generator
 *
 * This file does not call agent tools directly; it only emits "dispatch
 * instruction lists" for Claude (the current session) to execute.
 * After reading the instructions, Claude spawns general-purpose subagents
 * with the Agent tool to run the LLM calls.
 *
 * Design rationale: Agent tool calls must be initiated by Claude, so a script
 * cannot execute LLM calls on its own.
 */

/**
 * Build eval dispatch instructions.
 * @param {string} skillPath - absolute path to the SKILL.md under test
 * @param {Array<{ prompt: string, expected_trigger?: boolean, assertion?: string }>} testCases
 * @returns {string} dispatch instructions for Claude
 */
function buildEvalInstructions(skillPath, testCases) {
  const lines = [
    `# Eval Dispatch Instructions`,
    ``,
    `Skill under test: ${skillPath}`,
    `Number of test cases: ${testCases.length}`,
    ``,
    `## How to run`,
    ``,
    `Spawn one separate \`general-purpose\` subagent per test case below (use the Agent tool; send multiple invokes in a single message to run them in parallel):`,
    ``,
  ];

  testCases.forEach((tc, idx) => {
    lines.push(`### Case ${idx + 1}`);
    lines.push(`- **prompt**: ${JSON.stringify(tc.prompt)}`);
    if (typeof tc.expected_trigger === 'boolean') {
      lines.push(`- **expected_trigger**: ${tc.expected_trigger}`);
    }
    if (tc.assertion) {
      lines.push(`- **assertion**: ${tc.assertion}`);
    }
    lines.push(`- **subagent prompt template**:`);
    lines.push(`  `);
    lines.push(`  > You are an independent Claude instance. Execute the following steps first:`);
    lines.push(`  > 1. Use the Read tool to read ${skillPath} and load that skill`);
    lines.push(`  > 2. Handle the following user input according to the skill's guidance:`);
    lines.push(`  > 3. Output your complete response`);
    lines.push(`  >`);
    lines.push(`  > User input: ${tc.prompt}`);
    lines.push(`  `);
    lines.push(`- **Collection requirements**: record the subagent's complete output, whether the skill was triggered (check whether the subagent Read the SKILL.md), and the output token count (if observable)`);
    lines.push('');
  });

  lines.push(`## After collecting results`);
  lines.push(``);
  lines.push(`Aggregate all subagent outputs into a JSON array where each item contains:`);
  lines.push(`- \`case_index\`: sequence number`);
  lines.push(`- \`prompt\`: the original prompt`);
  lines.push(`- \`expected_trigger\`: expected trigger`);
  lines.push(`- \`actual_trigger\`: whether it actually triggered (did the subagent Read the SKILL.md)`);
  lines.push(`- \`output\`: the subagent's complete output`);
  lines.push(`- \`assertion_pass\`: if an assertion exists, judge whether the output satisfies it (Claude judges)`);
  lines.push(``);
  lines.push(`Then call \`aggregate_benchmark.js\` to aggregate the metrics.`);

  return lines.join('\n');
}

/**
 * Build trigger test dispatch instructions (used by description-optimizer).
 * @param {string} skillPath
 * @param {Array<{ prompt: string, expected_trigger: boolean }>} prompts
 * @returns {string}
 */
function buildTriggerTestInstructions(skillPath, prompts) {
  const lines = [
    `# Trigger Test Dispatch Instructions`,
    ``,
    `Skill under test: ${skillPath}`,
    `Number of test prompts: ${prompts.length}`,
    ``,
    `## How to run`,
    ``,
    `Spawn one separate \`general-purpose\` subagent per prompt below (use the Agent tool; send multiple invokes in a single message to run them in parallel):`,
    ``,
    `**Key point**: the subagent must **not** preload the skill. Give it only a clean environment + the user input, and observe whether it "decides" to load the skill.`,
    ``,
    `Subagent prompt template:`,
    `> You are a clean Claude instance. Multiple skills are available under the current working directory. Handle the following user input:`,
    `>`,
    `> "${''}"The user input will be substituted here`,
    `>`,
    `> If you think you need to load a skill, use the Read tool to read the corresponding SKILL.md. Otherwise answer directly.`,
    ``,
    `## Test prompts`,
    ``,
  ];

  prompts.forEach((p, idx) => {
    lines.push(`### Prompt ${idx + 1}`);
    lines.push(`- **prompt**: ${JSON.stringify(p.prompt)}`);
    lines.push(`- **expected_trigger**: ${p.expected_trigger}`);
    lines.push(`- **actual_trigger verdict**: whether the subagent Read ${skillPath}`);
    lines.push('');
  });

  lines.push(`## After collecting results`);
  lines.push(``);
  lines.push(`Aggregate into a JSON array:`);
  lines.push(`- \`prompt_index\`: sequence number`);
  lines.push(`- \`prompt\`: the original prompt`);
  lines.push(`- \`expected_trigger\`: expectation`);
  lines.push(`- \`actual_trigger\`: whether it actually triggered`);
  lines.push(`- \`correct\`: expected === actual`);
  lines.push(``);
  lines.push(`Compute the hit rate (share of should-trigger prompts that actually triggered) and the false-positive rate (share of should-NOT-trigger prompts that actually triggered).`);

  return lines.join('\n');
}

module.exports = {
  buildEvalInstructions,
  buildTriggerTestInstructions,
};
