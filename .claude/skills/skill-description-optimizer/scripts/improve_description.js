#!/usr/bin/env node
/**
 * improve_description.js — generate 3 candidate descriptions based on a diagnosis
 *
 * Usage: node improve_description.js <skill-path> --diagnosis <diagnosis.json>
 *
 * diagnosis.json format:
 * {
 *   "current_description": "...",
 *   "recall": 0.6,
 *   "fpr": 0.4,
 *   "failed_should_trigger": ["prompt1", "prompt2"],
 *   "failed_should_not_trigger": ["prompt3"]
 * }
 *
 * Output: a JSON array with 3 candidate descriptions (conservative/recommended/aggressive)
 */

const fs = require('fs');
const path = require('path');
const { loadSkill } = require('../../../../scripts/lib/skill_io');

function extractKeywords(prompts) {
  // Extract keywords from failed prompts (simple tokenization + stopword removal)
  const stop = new Set(['的', '了', '是', '在', '我', '你', '帮', '一下', '这个', '那个', 'a', 'the', 'is', 'to', 'how', 'what', '请', '可以', '能', '吧']);
  const words = [];
  prompts.forEach((p) => {
    String(p).split(/[\s,，。.!！?？、]+/).forEach((w) => {
      w = w.trim();
      if (w && w.length >= 2 && !stop.has(w.toLowerCase())) words.push(w);
    });
  });
  return [...new Set(words)].slice(0, 8);
}

function generate(currentDesc, diagnosis) {
  const candidates = [];
  const recall = diagnosis.recall ?? 1;
  const fpr = diagnosis.fpr ?? 0;
  const underTrigger = recall < 0.9;
  const overTrigger = fpr > 0.1;

  const failedShould = diagnosis.failed_should_trigger || [];
  const failedShouldNot = diagnosis.failed_should_not_trigger || [];
  const triggerKeywords = extractKeywords(failedShould);
  const negativeKeywords = extractKeywords(failedShouldNot);

  // Candidate A (conservative): add only the missing trigger phrases
  let a = currentDesc;
  if (underTrigger && triggerKeywords.length > 0) {
    const phrases = triggerKeywords.slice(0, 3).map((k) => `"${k}"`).join('/');
    a += ` Use whenever the user mentions ${phrases}.`;
  }
  candidates.push({
    name: 'A (conservative)',
    description: a,
    rationale: underTrigger ? 'Add the missing trigger phrases, without pushy wording' : 'No under-trigger problem; keep as is',
  });

  // Candidate B (recommended): trigger phrases + pushy + moderate negatives
  let b = currentDesc;
  if (underTrigger && triggerKeywords.length > 0) {
    const phrases = triggerKeywords.slice(0, 4).map((k) => `"${k}"`).join('/');
    b += ` Use whenever the user says ${phrases}, or mentions related concepts even without explicitly asking.`;
  }
  if (overTrigger && negativeKeywords.length > 0) {
    const negs = negativeKeywords.slice(0, 2).join(' or ');
    b += ` Do NOT use for ${negs}.`;
  }
  candidates.push({
    name: 'B (recommended)',
    description: b,
    rationale: 'Add trigger phrases + pushy wording + moderate negative boundaries',
  });

  // Candidate C (aggressive): trigger phrases + strong pushy + full negatives + concrete examples
  let c = currentDesc;
  if (underTrigger && triggerKeywords.length > 0) {
    const phrases = triggerKeywords.map((k) => `"${k}"`).join('/');
    c += ` Use whenever the user says ${phrases}, wants related functionality even without using these exact words, or describes scenarios that match this skill's purpose. Make sure to use this skill proactively whenever the context fits.`;
  }
  if (overTrigger && negativeKeywords.length > 0) {
    const negs = negativeKeywords.join(', ');
    c += ` Do NOT use for ${negs} — those have dedicated skills or are out of scope.`;
  }
  candidates.push({
    name: 'C (aggressive)',
    description: c,
    rationale: 'Add trigger phrases + strong pushy + full negative boundaries + proactive-trigger suggestion',
  });

  return candidates;
}

function main() {
  const args = process.argv.slice(2);
  const skillPath = args[0];
  if (!skillPath) {
    console.error('Usage: node improve_description.js <skill-path> --diagnosis <diagnosis.json>');
    process.exit(1);
  }

  const skill = loadSkill(path.resolve(skillPath));
  if (!skill.skillMdPath) {
    console.error('✗ SKILL.md not found');
    process.exit(1);
  }

  const diagIdx = args.indexOf('--diagnosis');
  let diagnosis = {};
  if (diagIdx !== -1 && args[diagIdx + 1]) {
    diagnosis = JSON.parse(fs.readFileSync(args[diagIdx + 1], 'utf8'));
  } else {
    // Use default values when no diagnosis is provided
    diagnosis = { recall: 0.5, fpr: 0.5, failed_should_trigger: [], failed_should_not_trigger: [] };
  }

  diagnosis.current_description = skill.frontmatter.description || '';

  const candidates = generate(diagnosis.current_description, diagnosis);

  // Validate length
  candidates.forEach((c) => {
    if (c.description.length > 1024) {
      c.warning = `description is ${c.description.length} characters, over the 1024 limit; trim it`;
    }
    if (/[<>]/.test(c.description)) {
      c.warning = 'description contains < or >; remove them';
    }
  });

  console.log(JSON.stringify({
    skill: skill.name,
    current_description: diagnosis.current_description,
    diagnosis: { recall: diagnosis.recall, fpr: diagnosis.fpr },
    candidates,
  }, null, 2));

  console.error('\n→ 3 candidate descriptions generated');
  console.error('→ Have Claude draft the final copy from these candidates, then run trigger_test.js on the test set to pick the best');
}

main();
