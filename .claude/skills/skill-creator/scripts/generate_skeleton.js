#!/usr/bin/env node
/**
 * generate_skeleton.js — generate the directory skeleton for a new skill
 *
 * Usage: node generate_skeleton.js <skill-name> <target-dir> [--pattern <pattern>] [--with-scripts] [--with-references] [--with-assets]
 *
 * Creates:
 * <target-dir>/<skill-name>/
 * ├── SKILL.md          # minimal skeleton
 * ├── scripts/          # only with --with-scripts or when the pattern needs it
 * ├── references/       # only with --with-references or when content is expected to exceed 500 lines
 * └── assets/           # only with --with-assets or the Generator pattern
 */

const fs = require('fs');
const path = require('path');

const PATTERNS_NEED_SCRIPTS = ['reviewer', 'pipeline', 'tool-wrapper'];
const PATTERNS_NEED_REFERENCES = ['tool-wrapper', 'generator', 'reviewer'];
const PATTERNS_NEED_ASSETS = ['generator'];

function buildSkillMd(name, pattern) {
  const desc = `TODO: fill in the description. Structure: [what it does] + [when to trigger, with Chinese and English phrases] + [pushy wording] + [negative boundaries]. Use whenever the user says “trigger-phrase-1/trigger-phrase-2”, wants to <what it does> even without explicitly asking. Do NOT use for <what not to do>.`;
  const fm = [
    '---',
    `name: ${name}`,
    `description: ${desc}`,
    'metadata:',
    `  pattern: ${pattern || 'tool-wrapper'}`,
    '  author: TODO',
    '  version: 1.0.0',
    `trigger-words: "TODO+phraseA、TODO+phraseB"`,
    '---',
    '',
    `# ${name}`,
    '',
    `<one-paragraph intro: what this skill enables Claude to do>`,
    '',
    '## Important',
    '',
    '<put the most critical instructions here, up front>',
    '',
    '## Workflow',
    '',
    '1. Step one...',
    '2. Step two...',
    '',
    '## Pitfalls',
    '',
    '- **Pitfall 1**: <description + correct approach>',
    '- **Pitfall 2**: <description + correct approach>',
    '',
  ];

  if (pattern && PATTERNS_NEED_REFERENCES.includes(pattern)) {
    fm.push('## References', '', '- `references/conventions.md` — detailed conventions', '');
  }
  fm.push('## Further Reading', '', '- [SKILL.md Writing Guide](../../../references/writing-guide.md)', '');
  return fm.join('\n');
}

function main() {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.error('Usage: node generate_skeleton.js <skill-name> <target-dir> [--pattern <p>] [--with-scripts] [--with-references] [--with-assets]');
    process.exit(1);
  }
  const [name, targetDir] = args;
  let pattern = null;
  const flags = { scripts: false, references: false, assets: false };
  for (let i = 2; i < args.length; i++) {
    if (args[i] === '--pattern' && args[i + 1]) { pattern = args[++i]; }
    else if (args[i] === '--with-scripts') flags.scripts = true;
    else if (args[i] === '--with-references') flags.references = true;
    else if (args[i] === '--with-assets') flags.assets = true;
  }

  const skillDir = path.resolve(path.join(targetDir, name));
  if (fs.existsSync(skillDir)) {
    console.error(`✗ Directory already exists: ${skillDir}`);
    process.exit(1);
  }
  fs.mkdirSync(skillDir, { recursive: true });

  // SKILL.md
  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), buildSkillMd(name, pattern));

  // Subdirectories
  const wantScripts = flags.scripts || (pattern && PATTERNS_NEED_SCRIPTS.includes(pattern));
  const wantReferences = flags.references || (pattern && PATTERNS_NEED_REFERENCES.includes(pattern));
  const wantAssets = flags.assets || (pattern && PATTERNS_NEED_ASSETS.includes(pattern));

  if (wantScripts) {
    fs.mkdirSync(path.join(skillDir, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'scripts', '.gitkeep'), '');
  }
  if (wantReferences) {
    fs.mkdirSync(path.join(skillDir, 'references'), { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'references', 'conventions.md'), `# ${name} Conventions\n\n<put detailed conventions here>\n`);
  }
  if (wantAssets) {
    fs.mkdirSync(path.join(skillDir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'assets', '.gitkeep'), '');
  }

  console.log(`✓ Skill skeleton created: ${skillDir}`);
  console.log(`  pattern: ${pattern || '(unspecified)'}`);
  console.log(`  scripts: ${wantScripts}, references: ${wantReferences}, assets: ${wantAssets}`);
  console.log('');
  console.log('Next steps:');
  console.log(`  1. Edit SKILL.md to fill in the TODO placeholders`);
  console.log(`  2. Run skill-validator to validate: node <validator>/scripts/quick_validate.js ${skillDir}`);
}

main();
