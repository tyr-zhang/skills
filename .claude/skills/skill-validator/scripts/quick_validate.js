#!/usr/bin/env node
/**
 * quick_validate.js — skill structural compliance validation (22 rules, 3 severity levels)
 *
 * Usage: node quick_validate.js <skill-dir>
 * Output: JSON + human-readable Markdown
 */

const fs = require('fs');
const path = require('path');
const { loadSkill, countBody, extractSections, parseTriggerWords } = require('../../../../scripts/lib/skill_io');

const KEBAB_RE = /^[a-z][a-z0-9-]*$/;
const TRIGGER_SEP_RE = /[、,，|]/;

function check(skill) {
  const findings = [];
  const fm = skill.frontmatter || {};
  const body = skill.body || '';
  const { lines, words, chars } = countBody(body);
  const sections = extractSections(body);

  // ---- error (1-8) ----
  // 1. SKILL.md exists with correct casing
  if (!skill.skillMdPath) {
    findings.push({ level: 'error', rule: 1, message: 'SKILL.md does not exist (note: case-sensitive, must be all uppercase)', fix: 'Create the SKILL.md file (not skill.md or Skill.md)' });
  }

  // 2. frontmatter exists and is valid YAML
  if (skill.skillMdPath && Object.keys(fm).length === 0) {
    findings.push({ level: 'error', rule: 2, message: 'frontmatter missing or failed to parse', fix: 'Add YAML frontmatter wrapped in --- at the top of SKILL.md' });
  }

  // 3. name field exists, kebab-case, matches directory name
  if (!fm.name) {
    findings.push({ level: 'error', rule: 3, message: 'frontmatter missing name field', fix: 'Add a name field in kebab-case, matching the directory name' });
  } else {
    if (!KEBAB_RE.test(fm.name)) {
      findings.push({ level: 'error', rule: 3, message: `name '${fm.name}' is not kebab-case (lowercase letters/digits/hyphens only, first character must be a letter)`, fix: `Convert to kebab-case, e.g. '${fm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}'` });
    }
    if (fm.name !== skill.name) {
      findings.push({ level: 'error', rule: 3, message: `name '${fm.name}' does not match directory name '${skill.name}'`, fix: `Change name to '${skill.name}', or rename the directory to '${fm.name}'` });
    }
  }

  // 4. description exists, non-empty, ≤1024 characters, no < >
  if (!fm.description) {
    findings.push({ level: 'error', rule: 4, message: 'frontmatter missing description field', fix: 'Add a description containing "what it does + when to use it"' });
  } else {
    const desc = String(fm.description);
    if (desc.length > 1024) {
      findings.push({ level: 'error', rule: 4, message: `description length ${desc.length} exceeds the 1024-character limit`, fix: 'Shorten the description and move detailed content into the SKILL.md body' });
    }
    if (/[<>]/.test(desc)) {
      findings.push({ level: 'error', rule: 4, message: 'description contains XML angle brackets < >', fix: 'Remove < > and use other wording' });
    }
  }

  // 5. name does not start with claude/anthropic
  if (fm.name && /^(claude|anthropic)/i.test(fm.name)) {
    findings.push({ level: 'error', rule: 5, message: `name '${fm.name}' starts with the reserved prefix claude/anthropic`, fix: 'Use a different prefix' });
  }

  // 6. directory name contains no spaces/underscores/uppercase
  if (!KEBAB_RE.test(skill.name)) {
    findings.push({ level: 'error', rule: 6, message: `directory name '${skill.name}' is not kebab-case`, fix: `Rename the directory to kebab-case` });
  }

  // 7. trigger-words exists and is non-empty
  if (!fm['trigger-words']) {
    findings.push({ level: 'error', rule: 7, message: 'frontmatter missing trigger-words (hard requirement in this marketplace; agent-gate rejects without it)', fix: 'Add trigger-words, e.g. "创建+技能、创建+skill"' });
  }

  // 8. trigger-words syntax is valid
  if (fm['trigger-words']) {
    const groups = parseTriggerWords(fm['trigger-words']);
    // Invalid: group is empty, or every term in the group is a single character (agent-gate filters out groups made up of "single-character short terms")
    const invalid = groups.filter((g) => g.terms.length === 0 || g.terms.every((t) => t.length < 2));
    if (groups.length === 0) {
      findings.push({ level: 'error', rule: 8, message: 'trigger-words is empty or contains only separators', fix: 'Add at least one term group' });
    } else if (invalid.length > 0) {
      findings.push({ level: 'error', rule: 8, message: `trigger-words contains invalid groups (groups of single-character terms match too easily): ${invalid.map((g) => g.raw).join(', ')}`, fix: 'Each group must contain at least one term of ≥2 characters' });
    }
  }

  // ---- warning (9-17) ----
  // 9. SKILL.md body ≤300 lines
  if (lines > 300) {
    findings.push({ level: 'warning', rule: 9, message: `SKILL.md body is ${lines} lines, exceeding the recommended 300-line limit`, fix: 'Consider splitting into references/, see recipe 1 in references/refactor-recipes.md' });
  }

  // 10. SKILL.md body ≤3000 words
  if (words > 3000) {
    findings.push({ level: 'warning', rule: 10, message: `SKILL.md body is ${words} words, exceeding the recommended 3000-word limit`, fix: 'Split into references/' });
  }

  // 11. description contains both "what it does" + "when to use it" (heuristic)
  if (fm.description) {
    const desc = String(fm.description).toLowerCase();
    const hasWhat = /create|generate|validate|review|refactor|optimize|build|analyze|publish|test|创建|生成|验证|审查|重构|优化|分析|发布|测试/.test(desc);
    const hasWhen = /use when|use whenever|当用户|触发|时使用|use if/.test(desc.toLowerCase());
    if (!hasWhat || !hasWhen) {
      findings.push({ level: 'warning', rule: 11, message: `description appears to be missing the ${!hasWhat ? '"what it does"' : ''}${!hasWhat && !hasWhen ? ' + ' : ''}${!hasWhen ? '"when to use it"' : ''} part`, fix: 'description should contain [what it does] + [when it triggers]' });
    }
  }

  // 12. no leftover README.md
  const readmePath = path.join(skill.dir, 'README.md');
  if (fs.existsSync(readmePath)) {
    findings.push({ level: 'warning', rule: 12, message: 'README.md exists inside the skill directory (documentation should be merged into SKILL.md or references/)', fix: 'Delete README.md or move it to references/' });
  }

  // 13. scripts in scripts/ have a shebang
  if (skill.scripts.length > 0) {
    skill.scripts.forEach((f) => {
      if (f.endsWith('.js') || f.endsWith('.sh') || f.endsWith('.py')) {
        const fp = path.join(skill.dir, 'scripts', f);
        try {
          const head = fs.readFileSync(fp, 'utf8').slice(0, 50);
          if (!/^#!/.test(head)) {
            findings.push({ level: 'warning', rule: 13, message: `scripts/${f} is missing a shebang`, fix: `Add #!/usr/bin/env node (or python3/bash) as the first line of the file` });
          }
        } catch (e) { /* ignore read failures */ }
      }
    });
  }

  // 14. files referenced from references/ all exist (only checks backtick-wrapped path references, not plain-text mentions)
  const refMatches = body.match(/`(\.\.\/)*references\/[a-zA-Z0-9_\-./]+\.md`/g) || [];
  const referenced = [...new Set(refMatches.map((s) => s.replace(/`/g, '')))];
  referenced.forEach((r) => {
    const rp = path.resolve(skill.dir, r);
    if (!fs.existsSync(rp)) {
      findings.push({ level: 'warning', rule: 14, message: `Referenced ${r} does not exist (resolves to ${rp})`, fix: `Create ${r} or remove the reference` });
    }
  });

  // 15. files referenced from assets/ all exist
  const assetMatches = body.match(/`(\.\.\/)*assets\/[a-zA-Z0-9_\-./]+`/g) || [];
  const referencedAssets = [...new Set(assetMatches.map((s) => s.replace(/`/g, '')))];
  referencedAssets.forEach((a) => {
    const ap = path.resolve(skill.dir, a);
    if (!fs.existsSync(ap)) {
      findings.push({ level: 'warning', rule: 15, message: `Referenced ${a} does not exist`, fix: `Create ${a} or remove the reference` });
    }
  });

  // 16. compatibility field, if present, ≤500 characters
  if (fm.compatibility && String(fm.compatibility).length > 500) {
    findings.push({ level: 'warning', rule: 16, message: `compatibility field is ${String(fm.compatibility).length} characters, exceeding the 500 limit`, fix: 'Shorten compatibility' });
  }

  // 17. allowed-tools field, if present, has valid syntax (simple check: contains Bash/Edit/Read/Write/WebFetch etc.)
  if (fm['allowed-tools']) {
    const at = String(fm['allowed-tools']);
    if (!/[A-Z]/.test(at)) {
      findings.push({ level: 'warning', rule: 17, message: `allowed-tools '${at}' appears to contain no valid tool name`, fix: 'Format like "Bash(python:*) WebFetch Read"' });
    }
  }

  // ---- info (18-22) ----
  // 18. recommend a ## Critical / ## IMPORTANT section
  if (!/^##\s+(重要|Critical|IMPORTANT)/m.test(body)) {
    findings.push({ level: 'info', rule: 18, message: 'Suggest adding a ## 重要 (Critical) section up front for key instructions', fix: 'Add a ## 重要 (Critical) section at the top of the body' });
  }

  // 19. recommend a gotchas section
  if (!/^##\s+(踩坑|Gotcha|Pitfall)/im.test(body)) {
    findings.push({ level: 'info', rule: 19, message: 'Suggest adding a gotchas section (## 踩坑点)', fix: 'Record the common failure points Claude hits when using this skill' });
  }

  // 20. recommend concrete trigger phrases in the description
  if (fm.description) {
    const desc = String(fm.description);
    if (!/["「]/.test(desc) && !/当用户说/.test(desc)) {
      findings.push({ level: 'info', rule: 20, message: 'Suggest including concrete trigger-phrase examples in the description (wrapped in quotes)', fix: 'Add phrases in the "当用户说 X 时使用" format' });
    }
  }

  // 21. recommend metadata with author/version
  if (!fm.metadata || !fm.metadata.author || !fm.metadata.version) {
    const missing = !fm.metadata ? 'metadata' : (!fm.metadata.author ? 'author' : 'version');
    findings.push({ level: 'info', rule: 21, message: `Suggest including ${missing} in metadata`, fix: 'Add metadata: { author, version } to the frontmatter' });
  }

  // 22. recommend further-reading links at the end
  if (!/延伸阅读|Further Reading|References/i.test(body)) {
    findings.push({ level: 'info', rule: 22, message: 'Suggest adding "延伸阅读 (Further Reading)" links at the end', fix: 'List links to reference documents' });
  }

  return { findings, lines, words, chars, sections };
}

function main() {
  const skillDir = process.argv[2];
  if (!skillDir) {
    console.error('Usage: node quick_validate.js <skill-dir>');
    process.exit(1);
  }

  const skill = loadSkill(path.resolve(skillDir));
  if (!skill.exists) {
    console.error(`✗ Directory does not exist: ${skillDir}`);
    process.exit(1);
  }

  const { findings, lines, words, chars, sections } = check(skill);
  const errors = findings.filter((f) => f.level === 'error');
  const warnings = findings.filter((f) => f.level === 'warning');
  const infos = findings.filter((f) => f.level === 'info');

  const result = {
    skill: skill.name,
    dir: skill.dir,
    passed: errors.length === 0,
    summary: { error: errors.length, warning: warnings.length, info: infos.length },
    stats: { lines, words, chars, sections: sections.length, scripts: skill.scripts.length, references: skill.references.length, assets: skill.assets.length },
    findings,
  };

  // JSON output to stdout (for consumption by other scripts)
  console.log(JSON.stringify(result, null, 2));

  // Human-readable Markdown output to stderr
  const lines2 = [
    `## Review Report: ${skill.name}`,
    '',
    `**Overall**: ${result.passed ? '✓ Passed' : '✗ Failed'} (${errors.length} error / ${warnings.length} warning / ${infos.length} info)`,
    '',
    `**Stats**: ${lines} lines / ${chars} chars / ${words} words / ${sections.length} sections / ${skill.scripts.length} scripts / ${skill.references.length} references / ${skill.assets.length} assets`,
    '',
  ];
  ['error', 'warning', 'info'].forEach((level) => {
    const items = findings.filter((f) => f.level === level);
    if (items.length === 0) return;
    const label = level === 'error' ? 'error (must fix)' : level === 'warning' ? 'warning (should fix)' : 'info (consider)';
    lines2.push(`### ${label}`);
    items.forEach((f) => {
      lines2.push(`- [Rule ${f.rule}] ${f.message}`);
      if (f.fix) lines2.push(`  → Fix: ${f.fix}`);
    });
    lines2.push('');
  });
  console.error(lines2.join('\n'));
}

main();
