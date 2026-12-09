#!/usr/bin/env node
/**
 * generate_test_cases.js — heuristically generate a test-cases.json skeleton for a skill
 *
 * Usage: node generate_test_cases.js <skill-path> [--count <n>] [--output <path>]
 *
 * Generates:
 * - 4 should-trigger prompts (core + paraphrase + English + edge)
 * - 4 should-NOT-trigger prompts (extracted from the description's "Do NOT use for", or generic adjacent scenarios)
 */

const fs = require('fs');
const path = require('path');
const { loadSkill, parseTriggerWords } = require('../../../../scripts/lib/skill_io');

const FALLBACK_NEGATIVE = [
  { prompt: '验证这个 skill 的 frontmatter 是否合规', expected_trigger: false, assertion: 'Should trigger skill-validator (验证+skill), not the skill under test' },
  { prompt: '重构一下这个 skill，它太长了', expected_trigger: false, assertion: 'Should trigger skill-refactor (重构+skill)' },
  { prompt: '评估一下这个 skill 的触发效果', expected_trigger: false, assertion: 'Should trigger skill-evaluator (评估+skill)' },
  { prompt: '优化一下这个 skill 的 description', expected_trigger: false, assertion: 'Should trigger skill-description-optimizer (优化+description)' },
];

function extractNegativeScenarios(description) {
  if (!description) return [];
  // Match "Do NOT use for X" or the Chinese "不用于 X"
  const matches = [];
  const re1 = /Do NOT use for ([^.，,;\n]+(?:[,，][^.，,;\n]+)*)/gi;
  const re2 = /不(?:要|应|用于)([^.，,;\n]+)/g;
  let m;
  while ((m = re1.exec(description)) !== null) {
    matches.push(m[1].trim());
  }
  while ((m = re2.exec(description)) !== null) {
    matches.push(m[1].trim());
  }
  return matches;
}

function generatePositive(skill) {
  const fm = skill.frontmatter || {};
  const desc = String(fm.description || '');
  const groups = parseTriggerWords(fm['trigger-words'] || '');
  const cases = [];

  // 1. Core scenario: first trigger-word phrase + business context
  if (groups.length > 0) {
    const coreTerms = groups[0].terms;
    cases.push({
      prompt: `帮我${coreTerms.join('')}，处理一下我的业务场景`,
      expected_trigger: true,
      assertion: `Should trigger ${skill.name} (${coreTerms.join('+')}); start processing`,
    });
  }

  // 2. Paraphrase: second phrase or colloquial wording
  if (groups.length > 1) {
    const t = groups[1].terms;
    cases.push({
      prompt: `我想${t.join('')}来封装一个流程`,
      expected_trigger: true,
      assertion: `Should trigger ${skill.name} (${t.join('+')}); colloquial wording`,
    });
  } else if (groups.length === 1) {
    cases.push({
      prompt: `能不能${groups[0].terms.join('')}？有个需求想处理`,
      expected_trigger: true,
      assertion: `Should trigger ${skill.name} (${groups[0].terms.join('+')}); colloquial wording`,
    });
  }

  // 3. English trigger (if trigger-words or description contains English)
  if (/[a-zA-Z]/.test(fm['trigger-words'] || '') || /turn into|create|generate|validate|refactor|optimize/.test(desc)) {
    const engVerb = /create/i.test(desc) ? 'create' : /generate/i.test(desc) ? 'generate' : /validate/i.test(desc) ? 'validate' : 'handle';
    cases.push({
      prompt: `help me ${engVerb} this`,
      expected_trigger: true,
      assertion: `Should trigger ${skill.name} (English trigger scenario)`,
    });
  }

  // 4. Edge scenario: contains a trigger word but vague wording
  if (groups.length > 0) {
    const t = groups[0].terms;
    cases.push({
      prompt: `${t.join('')}相关的事情帮我看看`,
      expected_trigger: true,
      assertion: `Should trigger ${skill.name}; vague wording but contains trigger words`,
    });
  }

  return cases;
}

function generateNegative(skill) {
  const fm = skill.frontmatter || {};
  const desc = String(fm.description || '');
  const negatives = extractNegativeScenarios(desc);

  if (negatives.length >= 4) {
    return negatives.slice(0, 4).map((n) => ({
      prompt: `帮我处理${n}`,
      expected_trigger: false,
      assertion: `Should NOT trigger ${skill.name} (description declares it is not for ${n})`,
    }));
  }

  // Fewer than 4; pad with the fallback list
  const cases = negatives.map((n) => ({
    prompt: `帮我处理${n}`,
    expected_trigger: false,
    assertion: `Should NOT trigger ${skill.name} (description declares it is not for ${n})`,
  }));
  for (let i = cases.length; i < 4 && i - cases.length < FALLBACK_NEGATIVE.length; i++) {
    cases.push(FALLBACK_NEGATIVE[i - cases.length]);
  }
  return cases;
}

function main() {
  const args = process.argv.slice(2);
  const skillPath = args[0];
  if (!skillPath) {
    console.error('Usage: node generate_test_cases.js <skill-path> [--count <n>] [--output <path>]');
    process.exit(1);
  }

  const skillDir = path.resolve(path.dirname(skillPath));
  const skill = loadSkill(skillDir);
  if (!skill.skillMdPath) {
    console.error(`✗ SKILL.md not found: ${skillDir}`);
    process.exit(1);
  }

  let count = 8;
  const countIdx = args.indexOf('--count');
  if (countIdx !== -1 && args[countIdx + 1]) count = parseInt(args[countIdx + 1], 10);

  const positive = generatePositive(skill).slice(0, Math.floor(count / 2));
  const negative = generateNegative(skill).slice(0, count - positive.length);
  const testCases = [...positive, ...negative];

  const outputIdx = args.indexOf('--output');
  const outputPath = outputIdx !== -1 ? args[outputIdx + 1] : path.join(skillDir, 'test-cases.json');

  fs.writeFileSync(outputPath, JSON.stringify(testCases, null, 2));
  console.log(JSON.stringify(testCases, null, 2));
  console.error(`\n→ ${testCases.length} test cases written to ${outputPath}`);
  console.error(`→ Review and adjust the prompts, then run the eval with skill-evaluator`);
}

main();
