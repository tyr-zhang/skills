#!/usr/bin/env node
/**
 * analyze_structure.js — Analyze a skill's structure and output a refactor suggestion report
 *
 * Runs 5 categories of threshold checks:
 * 1. Over-length split (>300 lines / >3000 words)
 * 2. Progressive disclosure refactor (any section >100 lines)
 * 3. Pattern application (metadata.pattern missing or mismatched)
 * 4. Duplicate instruction merge (the same instruction appears in ≥3 sections)
 * 5. Directory structure fix (files in the wrong place for their purpose)
 * 6. frontmatter optimization (detect only, do not handle)
 *
 * Usage: node analyze_structure.js <skill-dir>
 * Output: JSON + human-readable Markdown
 */

const fs = require('fs');
const path = require('path');
const { loadSkill, countBody, extractSections } = require('../../../../scripts/lib/skill_io');
const { detectPattern } = require('../../../../scripts/lib/patterns');

function analyze(skill) {
  const suggestions = [];
  const fm = skill.frontmatter || {};
  const body = skill.body || '';
  const { lines, words } = countBody(body);
  const sections = extractSections(body);

  // 1. Over-length split
  if (lines > 300 || words > 3000) {
    suggestions.push({
      key: 'over-length',
      title: 'Over-length split',
      severity: 'warning',
      message: `SKILL.md has ${lines} lines / ${words} words, over the threshold (300 lines / 3000 words)`,
      strategy: 'Split sections by topic into references/<topic>.md; keep summary + pointer in the main file',
      recipe: 'references/refactor-recipes.md recipe 1',
      impact: 'Internal reference paths need updating',
    });
  }

  // 2. Progressive disclosure refactor
  const longSections = sections.filter((s) => {
    // Estimate the section's line count: up to the next heading of the same or higher level
    const nextIdx = sections.findIndex((s2) => s2.line > s.line && s2.level <= s.level);
    const endLine = nextIdx !== -1 ? sections[nextIdx].line : lines;
    return endLine - s.line > 100;
  });
  if (longSections.length > 0) {
    suggestions.push({
      key: 'progressive-disclosure',
      title: 'Progressive disclosure refactor',
      severity: 'warning',
      message: `${longSections.length} section(s) over 100 lines: ${longSections.map((s) => `"${s.title}"`).join(', ')}`,
      strategy: 'Move oversized sections to references/; keep a 3-5 line summary + pointer in the main file',
      recipe: 'references/refactor-recipes.md recipe 2',
      impact: 'Keeps the main file focused on the workflow',
    });
  }

  // 3. Pattern application
  const declaredPattern = fm.metadata && fm.metadata.pattern;
  const detectedPattern = detectPattern(fm, body);
  if (!declaredPattern) {
    suggestions.push({
      key: 'pattern-missing',
      title: 'Pattern application',
      severity: 'warning',
      message: `metadata.pattern missing; detected as: ${detectedPattern || 'unrecognized'}`,
      strategy: `Add metadata.pattern: ${detectedPattern || 'tool-wrapper'}, then adjust sections to that pattern's skeleton`,
      recipe: 'references/patterns.md',
      impact: 'frontmatter change + possible section adjustments',
    });
  } else if (detectedPattern && declaredPattern !== detectedPattern) {
    suggestions.push({
      key: 'pattern-mismatch',
      title: 'Pattern application',
      severity: 'info',
      message: `Declared pattern=${declaredPattern}, but the content looks more like ${detectedPattern}`,
      strategy: `Confirm the actual pattern; if ${detectedPattern} is correct, update metadata.pattern`,
      recipe: 'references/patterns.md',
      impact: 'Low',
    });
  }

  // 4. Duplicate instruction merge
  // Heuristic: extract all "调用/加载/运行 X" (call/load/run X) phrases and count occurrences
  const phraseRe = /(?:调用|加载|运行|执行|使用)\s+[`'\w/.-]+/g;
  const phraseCount = {};
  let m;
  while ((m = phraseRe.exec(body)) !== null) {
    const p = m[0];
    phraseCount[p] = (phraseCount[p] || 0) + 1;
  }
  const duplicated = Object.entries(phraseCount).filter(([, c]) => c >= 3);
  if (duplicated.length > 0) {
    suggestions.push({
      key: 'duplicate-merge',
      title: 'Duplicate instruction merge',
      severity: 'info',
      message: `${duplicated.length} instruction(s) appear in ≥3 places: ${duplicated.map(([p, c]) => `"${p}"×${c}`).join(', ')}`,
      strategy: 'Extract into a ## Common Workflow section; replace each occurrence with a reference',
      recipe: 'references/refactor-recipes.md recipe 4',
      impact: 'Removes redundancy',
    });
  }

  // 5. Directory structure fix
  const misplaced = [];
  if (skill.scripts.some((f) => f.endsWith('.md'))) {
    misplaced.push(`scripts/ contains .md files (should be moved to references/)`);
  }
  if (skill.assets.some((f) => f.endsWith('.md'))) {
    misplaced.push(`assets/ contains .md files (should be moved to references/; assets is only for binaries/templates)`);
  }
  if (skill.references.some((f) => f.endsWith('.js') || f.endsWith('.py') || f.endsWith('.sh'))) {
    misplaced.push(`references/ contains executable files (should be moved to scripts/)`);
  }
  if (misplaced.length > 0) {
    suggestions.push({
      key: 'dir-structure',
      title: 'Directory structure fix',
      severity: 'warning',
      message: misplaced.join('; '),
      strategy: 'Reclassify and move files by purpose',
      recipe: 'references/refactor-recipes.md recipe 5',
      impact: 'SKILL.md reference paths need updating',
    });
  }

  // 6. frontmatter optimization (detect only)
  const fmIssues = [];
  if (fm.description) {
    const desc = String(fm.description).toLowerCase();
    const hasWhen = /use when|use whenever|当用户|触发|时使用/.test(desc);
    if (!hasWhen) {
      fmIssues.push('description lacks a "when to use" part');
    }
  }
  if (fmIssues.length > 0) {
    suggestions.push({
      key: 'frontmatter-optimization',
      title: 'frontmatter optimization',
      severity: 'info',
      message: fmIssues.join('; '),
      strategy: 'Not handled — recommend skill-description-optimizer',
      recipe: '— (not handled by this skill)',
      impact: '—',
      skip: true,
    });
  }

  return {
    skill: skill.name,
    dir: skill.dir,
    stats: { lines, words, sections: sections.length, scripts: skill.scripts.length, references: skill.references.length, assets: skill.assets.length },
    suggestions,
  };
}

function main() {
  const skillDir = process.argv[2];
  if (!skillDir) {
    console.error('Usage: node analyze_structure.js <skill-dir>');
    process.exit(1);
  }
  const skill = loadSkill(path.resolve(skillDir));
  if (!skill.exists) {
    console.error(`✗ Directory does not exist: ${skillDir}`);
    process.exit(1);
  }
  if (!skill.skillMdPath) {
    console.error(`✗ SKILL.md not found: ${skillDir}`);
    process.exit(1);
  }

  const result = analyze(skill);

  // JSON output
  console.log(JSON.stringify(result, null, 2));

  // Human-readable
  const lines = [
    `## Refactor Suggestion Report: ${result.skill}`,
    '',
    `**Stats**: ${result.stats.lines} lines / ${result.stats.words} words / ${result.stats.sections} sections / ${result.stats.scripts} scripts / ${result.stats.references} references / ${result.stats.assets} assets`,
    '',
  ];
  const actionable = result.suggestions.filter((s) => !s.skip);
  const skip = result.suggestions.filter((s) => s.skip);

  if (actionable.length > 0) {
    lines.push('### Suggested Refactor Items', '');
    actionable.forEach((s, i) => {
      lines.push(`${i + 1}. **[${s.title}]** ${s.message}`);
      lines.push(`   - Strategy: ${s.strategy}`);
      lines.push(`   - Recipe: ${s.recipe}`);
      lines.push(`   - Impact: ${s.impact}`);
      lines.push('');
    });
  } else {
    lines.push('### Suggested Refactor Items', '', '✓ No refactor suggestions; structure is good', '');
  }

  if (skip.length > 0) {
    lines.push('### Items Not Handled', '');
    skip.forEach((s) => {
      lines.push(`- **[${s.title}]** ${s.message}`);
      lines.push(`  → ${s.strategy}`);
    });
    lines.push('');
  }

  console.error(lines.join('\n'));
}

main();
