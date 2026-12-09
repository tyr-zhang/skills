/**
 * skill_io.js — skill directory scanning + frontmatter parsing
 *
 * Provides common load/parse capabilities for skill directories, shared by
 * skill-validator / skill-creator / skill-evaluator / skill-refactor /
 * skill-description-optimizer.
 *
 * Dependencies: gray-matter (frontmatter parsing), fs, path
 */

const fs = require('fs');
const path = require('path');

let matter;
try {
  matter = require('gray-matter');
} catch (e) {
  // Fall back to minimal frontmatter parsing when the dependency is not installed
  matter = null;
}

/**
 * Minimal frontmatter parser (only used when gray-matter is unavailable).
 * Supports simple `key: value` lines only; no multi-line values, arrays, or nested objects.
 */
function parseFrontmatterFallback(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return { data: {}, content };
  const data = {};
  match[1].split('\n').forEach((line) => {
    const idx = line.indexOf(':');
    if (idx === -1) return;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (key) data[key] = val;
  });
  return { data, content: match[2] || '' };
}

/**
 * Parse SKILL.md content.
 * @param {string} content - SKILL.md file content
 * @returns {{ data: object, content: string }} frontmatter data + body
 */
function parseSkillFile(content) {
  if (matter) return matter(content);
  return parseFrontmatterFallback(content);
}

/**
 * Load one skill directory.
 * @param {string} skillDir - absolute path to the skill directory
 * @returns {{
 *   dir: string,
 *   name: string,
 *   skillMdPath: string|null,
 *   frontmatter: object,
 *   body: string,
 *   scripts: string[],
 *   references: string[],
 *   assets: string[],
 *   exists: boolean,
 *   errors: string[]
 * }}
 */
function loadSkill(skillDir) {
  const result = {
    dir: skillDir,
    name: path.basename(skillDir),
    skillMdPath: null,
    frontmatter: {},
    body: '',
    scripts: [],
    references: [],
    assets: [],
    exists: false,
    errors: [],
  };

  if (!fs.existsSync(skillDir)) {
    result.errors.push(`directory does not exist: ${skillDir}`);
    return result;
  }
  result.exists = true;

  // SKILL.md (case-sensitive)
  const skillMdPath = path.join(skillDir, 'SKILL.md');
  if (fs.existsSync(skillMdPath)) {
    result.skillMdPath = skillMdPath;
    const raw = fs.readFileSync(skillMdPath, 'utf8');
    const parsed = parseSkillFile(raw);
    result.frontmatter = parsed.data || {};
    result.body = parsed.content || '';
  } else {
    result.errors.push('SKILL.md does not exist (note: case-sensitive)');
  }

  // List subdirectories
  const subdirs = ['scripts', 'references', 'assets'];
  subdirs.forEach((sub) => {
    const subPath = path.join(skillDir, sub);
    if (fs.existsSync(subPath) && fs.statSync(subPath).isDirectory()) {
      const files = fs.readdirSync(subPath);
      result[sub] = files.filter((f) => !f.startsWith('.'));
    }
  });

  return result;
}

/**
 * Scan every skill under a directory (top-level subdirectories containing SKILL.md).
 * @param {string} skillsRoot - the skills/ directory
 * @returns {Array} array of loadSkill results
 */
function scanSkills(skillsRoot) {
  if (!fs.existsSync(skillsRoot)) return [];
  return fs
    .readdirSync(skillsRoot)
    .filter((name) => {
      const p = path.join(skillsRoot, name);
      return fs.statSync(p).isDirectory() && fs.existsSync(path.join(p, 'SKILL.md'));
    })
    .map((name) => loadSkill(path.join(skillsRoot, name)));
}

/**
 * Count lines/words/chars of a SKILL.md body.
 * @param {string} body - SKILL.md body (frontmatter removed)
 * @returns {{ lines: number, words: number, chars: number }}
 */
function countBody(body) {
  const lines = body ? body.split('\n').length : 0;
  const words = body ? body.split(/\s+/).filter(Boolean).length : 0;
  const chars = body ? body.length : 0;
  return { lines, words, chars };
}

/**
 * Extract all section headings (## / ###).
 * @param {string} body
 * @returns {Array<{ level: number, title: string, line: number }>}
 */
function extractSections(body) {
  const sections = [];
  body.split('\n').forEach((line, idx) => {
    const m = line.match(/^(#{2,3})\s+(.+?)\s*$/);
    if (m) sections.push({ level: m[1].length, title: m[2], line: idx + 1 });
  });
  return sections;
}

/**
 * Parse a trigger-words string into an array of term groups.
 * Supported separators: 、 , ， |
 * Inside a group, + means AND.
 * @param {string} str
 * @returns {Array<{ raw: string, terms: string[] }>}
 */
function parseTriggerWords(str) {
  if (!str) return [];
  return String(str)
    .split(/[、,，|]/)
    .map((g) => g.trim())
    .filter(Boolean)
    .map((g) => ({
      raw: g,
      terms: g.split('+').map((t) => t.trim()).filter(Boolean),
    }));
}

module.exports = {
  parseSkillFile,
  loadSkill,
  scanSkills,
  countBody,
  extractSections,
  parseTriggerWords,
};
