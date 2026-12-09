#!/usr/bin/env node
/**
 * generate_docs.js — generate user-facing documentation from SKILL.md
 *
 * Outputs three parts:
 * A. README fragment (Markdown)
 * B. Help-menu entry (single line)
 * C. CHANGELOG skeleton (optional)
 *
 * Usage: node generate_docs.js <skill-path> [--readme <path>] [--changelog] [--update-section]
 */

const fs = require('fs');
const path = require('path');
const { loadSkill } = require('../../../../scripts/lib/skill_io');

function buildReadmeFragment(skill) {
  const fm = skill.frontmatter || {};
  const name = fm.name || skill.name;
  const desc = String(fm.description || '');
  const triggerWords = fm['trigger-words'] || '';
  const version = (fm.metadata && fm.metadata.version) || '1.0.0';

  // Extract a one-sentence summary from the description (content before the first period)
  const shortDesc = desc.split(/[.。]/)[0] || desc.slice(0, 100);

  const lines = [
    `### ${name}`,
    '',
    `${shortDesc}.`,
    '',
    `**trigger-words**: \`${triggerWords}\``,
    '',
    `**Version**: ${version}`,
    '',
    '**Usage example**:',
    `> (Please add typical usage scenarios)`,
    '',
    `→ Triggers ${name} → processing flow`,
    '',
  ];
  return lines.join('\n');
}

function buildHelpEntry(skill) {
  const fm = skill.frontmatter || {};
  const name = fm.name || skill.name;
  const desc = String(fm.description || '');
  const shortDesc = desc.split(/[.。]/)[0] || desc.slice(0, 60);
  const triggerWords = String(fm['trigger-words'] || '').split(/[、,，|]/).slice(0, 3).join('、');
  return `${name} — ${shortDesc} (trigger: ${triggerWords})`;
}

function buildChangelog(skill) {
  const fm = skill.frontmatter || {};
  const name = fm.name || skill.name;
  const version = (fm.metadata && fm.metadata.version) || '1.0.0';
  const today = new Date().toISOString().slice(0, 10);
  return `# Changelog\n\n## [${version}] - ${today}\n### Added\n- Initial version\n- First release of ${name}\n`;
}

function updateReadmeSection(readmePath, skillName, fragment) {
  if (!fs.existsSync(readmePath)) {
    // Create new
    const content = `# Skills\n\n${fragment}\n`;
    fs.writeFileSync(readmePath, content);
    return 'created';
  }
  let content = fs.readFileSync(readmePath, 'utf8');
  const sectionRe = new RegExp(`### ${skillName}[\\s\\S]*?(?=\\n### |$)`, 'g');
  if (sectionRe.test(content)) {
    content = content.replace(sectionRe, fragment.trimEnd() + '\n');
    fs.writeFileSync(readmePath, content);
    return 'updated';
  }
  // Append
  content = content.trimEnd() + '\n\n' + fragment + '\n';
  fs.writeFileSync(readmePath, content);
  return 'appended';
}

function main() {
  const args = process.argv.slice(2);
  const skillPath = args[0];
  if (!skillPath) {
    console.error('Usage: node generate_docs.js <skill-path> [--readme <path>] [--changelog] [--update-section]');
    process.exit(1);
  }

  const skillDir = path.resolve(path.dirname(skillPath));
  const skill = loadSkill(skillDir);
  if (!skill.skillMdPath) {
    console.error(`✗ SKILL.md does not exist: ${skillDir}`);
    process.exit(1);
  }

  const readmeIdx = args.indexOf('--readme');
  const wantChangelog = args.includes('--changelog');
  const wantUpdateSection = args.includes('--update-section');

  const fragment = buildReadmeFragment(skill);
  const helpEntry = buildHelpEntry(skill);

  console.log('=== A. README fragment ===');
  console.log(fragment);
  console.log('\n=== B. Help-menu entry ===');
  console.log(helpEntry);

  if (wantChangelog) {
    const changelog = buildChangelog(skill);
    console.log('\n=== C. CHANGELOG skeleton ===');
    console.log(changelog);
    const changelogPath = path.join(skillDir, 'CHANGELOG.md');
    fs.writeFileSync(changelogPath, changelog);
    console.error(`→ CHANGELOG written to ${changelogPath}`);
  }

  if (readmeIdx !== -1 && args[readmeIdx + 1]) {
    const readmePath = path.resolve(args[readmeIdx + 1]);
    const action = wantUpdateSection
      ? updateReadmeSection(readmePath, skill.frontmatter.name || skill.name, fragment)
      : (fs.existsSync(readmePath) ? 'appended' : 'created');
    if (!wantUpdateSection) {
      let content = fs.existsSync(readmePath) ? fs.readFileSync(readmePath, 'utf8').trimEnd() + '\n\n' : '';
      content += fragment + '\n';
      fs.writeFileSync(readmePath, content);
    }
    console.error(`→ README ${action}: ${readmePath}`);
  }
}

main();
