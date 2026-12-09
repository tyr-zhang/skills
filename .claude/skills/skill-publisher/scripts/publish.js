#!/usr/bin/env node
/**
 * publish.js — Publish a skill to the marketplace
 *
 * Flow:
 * 1. Run skill-validator validation (abort on errors)
 * 2. Bump the version number
 * 3. Update SKILL.md frontmatter
 * 4. Update marketplace.json (add or update the entry)
 * 5. Output a git commit guide
 *
 * Usage: node publish.js <skill-path> --marketplace <path> --bump <patch|minor|major> [--skip-validation]
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { loadSkill, parseSkillFile } = require('../../../../scripts/lib/skill_io');

function bumpVersion(version, type) {
  const parts = version.split('.').map((n) => parseInt(n, 10) || 0);
  while (parts.length < 3) parts.push(0);
  if (type === 'major') { parts[0]++; parts[1] = 0; parts[2] = 0; }
  else if (type === 'minor') { parts[1]++; parts[2] = 0; }
  else { parts[2]++; }
  return parts.join('.');
}

function updateSkillMd(skillPath, newVersion) {
  const raw = fs.readFileSync(skillPath, 'utf8');
  const match = raw.match(/^---\n([\s\S]*?)\n---/);
  if (!match) throw new Error('Cannot parse frontmatter');
  let fm = match[1];
  // Update metadata.version
  if (/metadata:/.test(fm) && /version:/.test(fm)) {
    fm = fm.replace(/(\s*version:\s*).*/, `$1${newVersion}`);
  } else if (/metadata:/.test(fm)) {
    fm = fm.replace(/(metadata:)/, `$1\n  version: ${newVersion}`);
  } else {
    fm += `\nmetadata:\n  version: ${newVersion}`;
  }
  const newRaw = `---\n${fm}\n---` + raw.slice(match[0].length);
  fs.writeFileSync(skillPath, newRaw);
}

function updateMarketplace(marketplacePath, skill, newVersion) {
  const mp = JSON.parse(fs.readFileSync(marketplacePath, 'utf8'));
  const fm = skill.frontmatter;
  const skillName = fm.name || skill.name;
  const skillDir = path.dirname(skill.skillMdPath);
  const repoRoot = path.dirname(marketplacePath);
  const source = './' + path.relative(repoRoot, skillDir);

  const entry = {
    name: skillName,
    source,
    description: String(fm.description || '').split(/[.。]/)[0]
  };

  const plugins = mp.plugins || [];
  const idx = plugins.findIndex((p) => p.name === skillName);
  if (idx === -1) {
    plugins.push(entry);
    console.error(`→ Added to marketplace: ${skillName}`);
  } else {
    plugins[idx] = { ...plugins[idx], ...entry };
    console.error(`→ Updated marketplace entry: ${skillName}`);
  }
  mp.plugins = plugins;
  fs.writeFileSync(marketplacePath, JSON.stringify(mp, null, 2) + '\n');
}

function main() {
  const args = process.argv.slice(2);
  const skillPath = args[0];
  if (!skillPath) {
    console.error('Usage: node publish.js <skill-path> --marketplace <path> --bump <patch|minor|major> [--skip-validation]');
    process.exit(1);
  }

  const absSkillPath = path.resolve(skillPath);
  const skillDir = path.dirname(absSkillPath);
  const skill = loadSkill(skillDir);
  if (!skill.skillMdPath) {
    console.error(`✗ SKILL.md not found: ${skillDir}`);
    process.exit(1);
  }

  const mpIdx = args.indexOf('--marketplace');
  const bumpIdx = args.indexOf('--bump');
  const skipValidation = args.includes('--skip-validation');

  if (mpIdx === -1 || !args[mpIdx + 1]) {
    console.error('✗ Missing --marketplace <path>');
    process.exit(1);
  }
  const marketplacePath = path.resolve(args[mpIdx + 1]);
  const bumpType = bumpIdx !== -1 && args[bumpIdx + 1] ? args[bumpIdx + 1] : 'patch';

  // Step 1: validation
  if (!skipValidation) {
    console.error('## Step 1: Pre-publish validation');
    const validatorPath = path.join(__dirname, '..', 'skill-validator', 'scripts', 'quick_validate.js');
    try {
      const output = execSync(`node "${validatorPath}" "${skillDir}" 2>&1`, { encoding: 'utf8' });
      const result = JSON.parse(output.split('\n').find((l) => l.startsWith('{')) || output);
      if (result.summary && result.summary.error > 0) {
        console.error(`✗ ${result.summary.error} error(s); publishing is blocked. Fix these first:`);
        result.findings.filter((f) => f.level === 'error').forEach((f) => {
          console.error(`  - [rule ${f.rule}] ${f.message}`);
        });
        process.exit(1);
      }
      console.error(`✓ Validation passed (${result.summary.error} error / ${result.summary.warning} warning / ${result.summary.info} info)`);
    } catch (e) {
      console.error(`⚠ Validation script failed: ${e.message} (use --skip-validation to skip)`);
      process.exit(1);
    }
  }

  // Step 2: bump version
  console.error('\n## Step 2: Version bump');
  const currentVersion = (skill.frontmatter.metadata && skill.frontmatter.metadata.version) || '1.0.0';
  const newVersion = bumpVersion(currentVersion, bumpType);
  console.error(`  ${currentVersion} → ${newVersion} (${bumpType})`);

  // Step 3: Update SKILL.md + marketplace.json
  console.error('\n## Step 3: Update files');
  updateSkillMd(absSkillPath, newVersion);
  console.error(`→ SKILL.md version updated`);
  updateMarketplace(marketplacePath, skill, newVersion);
  console.error(`→ marketplace.json updated`);

  // Step 4: git commit guide
  console.error('\n## Step 4: Commit guide');
  console.error('```bash');
  console.error(`git add ${path.relative(process.cwd(), absSkillPath)} ${path.relative(process.cwd(), marketplacePath)}`);
  console.error(`git commit -m "chore: bump ${skill.frontmatter.name || skill.name} to ${newVersion}"`);
  console.error('git push');
  console.error('');
  console.error('# WorkBuddy automatically scans marketplace.json; reopen the Expert Center to see the new entry');
  console.error(`# Confirm the skill is loaded: ${skill.frontmatter.name || skill.name}`);
  console.error('```');
  console.error('\n✓ Publish flow complete');
}

main();
