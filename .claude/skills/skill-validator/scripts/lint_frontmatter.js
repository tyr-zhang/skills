#!/usr/bin/env node
/**
 * lint_frontmatter.js — validates frontmatter-related rules only (lightweight mode)
 * Rules: 1-8, 16, 17, 20, 21
 *
 * Usage: node lint_frontmatter.js <skill-dir>
 */

const path = require('path');
const { loadSkill, parseTriggerWords } = require('../../../../scripts/lib/skill_io');

const KEBAB_RE = /^[a-z][a-z0-9-]*$/;

function lint(skill) {
  const findings = [];
  const fm = skill.frontmatter || {};

  // 1. SKILL.md exists
  if (!skill.skillMdPath) {
    findings.push({ level: 'error', rule: 1, message: 'SKILL.md does not exist' });
  }
  // 2. frontmatter is valid
  if (skill.skillMdPath && Object.keys(fm).length === 0) {
    findings.push({ level: 'error', rule: 2, message: 'frontmatter missing or failed to parse' });
  }
  // 3. name
  if (!fm.name) {
    findings.push({ level: 'error', rule: 3, message: 'missing name field' });
  } else {
    if (!KEBAB_RE.test(fm.name)) findings.push({ level: 'error', rule: 3, message: `name '${fm.name}' is not kebab-case` });
    if (fm.name !== skill.name) findings.push({ level: 'error', rule: 3, message: `name '${fm.name}' ≠ directory name '${skill.name}'` });
  }
  // 4. description
  if (!fm.description) {
    findings.push({ level: 'error', rule: 4, message: 'missing description' });
  } else {
    const d = String(fm.description);
    if (d.length > 1024) findings.push({ level: 'error', rule: 4, message: `description ${d.length} > 1024 characters` });
    if (/[<>]/.test(d)) findings.push({ level: 'error', rule: 4, message: 'description contains < >' });
  }
  // 5. name reserved prefix
  if (fm.name && /^(claude|anthropic)/i.test(fm.name)) {
    findings.push({ level: 'error', rule: 5, message: `name '${fm.name}' uses a reserved prefix` });
  }
  // 6. directory name kebab-case
  if (!KEBAB_RE.test(skill.name)) {
    findings.push({ level: 'error', rule: 6, message: `directory name '${skill.name}' is not kebab-case` });
  }
  // 7. trigger-words exists
  if (!fm['trigger-words']) {
    findings.push({ level: 'error', rule: 7, message: 'missing trigger-words' });
  }
  // 8. trigger-words syntax
  if (fm['trigger-words']) {
    const groups = parseTriggerWords(fm['trigger-words']);
    if (groups.length === 0) findings.push({ level: 'error', rule: 8, message: 'trigger-words is empty' });
  }
  // 16. compatibility
  if (fm.compatibility && String(fm.compatibility).length > 500) {
    findings.push({ level: 'warning', rule: 16, message: 'compatibility > 500 characters' });
  }
  // 17. allowed-tools
  if (fm['allowed-tools'] && !/[A-Z]/.test(String(fm['allowed-tools']))) {
    findings.push({ level: 'warning', rule: 17, message: 'allowed-tools appears to contain no valid tool name' });
  }
  // 20. description contains trigger phrases
  if (fm.description) {
    const d = String(fm.description);
    if (!/["「]/.test(d) && !/当用户说/.test(d)) {
      findings.push({ level: 'info', rule: 20, message: 'description should contain trigger-phrase examples' });
    }
  }
  // 21. metadata author/version
  if (!fm.metadata || !fm.metadata.author || !fm.metadata.version) {
    findings.push({ level: 'info', rule: 21, message: 'suggest including author+version in metadata' });
  }

  return findings;
}

function main() {
  const skillDir = process.argv[2];
  if (!skillDir) {
    console.error('Usage: node lint_frontmatter.js <skill-dir>');
    process.exit(1);
  }
  const skill = loadSkill(path.resolve(skillDir));
  if (!skill.exists) {
    console.error(`✗ Directory does not exist: ${skillDir}`);
    process.exit(1);
  }
  const findings = lint(skill);
  const errors = findings.filter((f) => f.level === 'error');
  const result = {
    skill: skill.name,
    passed: errors.length === 0,
    summary: {
      error: errors.length,
      warning: findings.filter((f) => f.level === 'warning').length,
      info: findings.filter((f) => f.level === 'info').length,
    },
    findings,
  };
  console.log(JSON.stringify(result, null, 2));
}

main();
