---
name: skill-doc-generator
description: Generate user-facing documentation for a skill by extracting its metadata and producing a README fragment, help-menu entry, and changelog skeleton. Use whenever the user says "生成文档/生成 skill 文档/更新 README/skill 文档/skill 文档生成", wants to bootstrap or refresh docs for an existing skill, or needs to sync README with SKILL.md. Do NOT use for writing SKILL.md itself (use skill-creator) or for generating test cases (use skill-test-generator).
metadata:
  pattern: generator
  output-format: markdown
  author: skills-master
  version: 1.0.0
trigger-words: "生成+文档、生成+skill+文档、更新+README、skill+文档、skill+文档+生成"
---

# Skill Doc Generator

Generate user-facing documentation from SKILL.md automatically. Generator pattern: load skill → extract metadata → fill template.

## Critical

- **Generate user docs only**: do not modify SKILL.md itself (that is skill-creator's job)
- **Sync, don't overwrite**: if the README already exists, update only the corresponding skill's section and keep everything else
- **The changelog is a skeleton**: generate an initial CHANGELOG.md, maintained manually afterwards

## Process

### Step 1: Load the skill

Ask the user for the path of the skill to document. Use the Read tool to read SKILL.md and extract:
- `name`, `description`, `trigger-words`, `metadata` (author/version/pattern)

### Step 2: Load the template

Load `assets/readme-fragment.md` to get the output structure.

### Step 3: Ask for missing information

Ask the user (skip if SKILL.md already provides it):
1. Usage examples for this skill (1-2 typical scenarios)
2. Whether to generate a changelog
3. Where to write the docs (default: the skill directory's README.md, or the corresponding section of the plugin root README.md)

### Step 4: Generate the documentation

Invoke `generate_docs.js`:

```bash
node <this-skill-dir>/scripts/generate_docs.js <skill-path> [--readme <path>] [--changelog] [--update-section]
```

The script outputs three parts:

**A. README fragment** (for insertion into the plugin README.md or the skill's own README.md):
```markdown
### skill-creator

Create new skills from scratch: intent capture/interview/SKILL.md authoring/directory skeleton.

**trigger-words**: `创建+技能、创建+skill、新建+skill、写+SKILL.md、做+一个+技能、turn+into+skill`

**Usage example**:
> Help me create a skill so Claude can correctly use our internal billing library

→ Triggers skill-creator → semi-structured interview → generates SKILL.md + directory skeleton
```

**B. Help-menu entry** (for agent-gate's help.js to display):
```
skill-creator — Create new skills from scratch (trigger: 创建+技能、新建+skill、turn+into+skill)
```

**C. CHANGELOG skeleton** (optional):
```markdown
# Changelog

## [1.0.0] - 2026-08-01
### Added
- Initial version
- Semi-structured Inversion interview process
- Full directory skeleton generation (SKILL.md + scripts/references/assets)
```

### Step 5: Write to disk + suggest next steps

- If `--readme` specifies a path: update the corresponding section of that README.md (with `--update-section`, replace only that skill's section and keep everything else)
- If `--changelog`: create `CHANGELOG.md` in the skill directory
- Suggest the user review the generated content and fill in usage examples

## Gotchas

- **Never overwrite an existing README**: use `--update-section` to update only the corresponding skill's section and keep everything else
- **The changelog is a skeleton only**: later version changes are maintained manually, not tracked automatically from git
- **Keep help-menu entries concise**: one line, with name + one-sentence description + key trigger-words
- **Examples must be real**: don't generate "TODO: add examples"; if the user supplied them, write real examples, otherwise leave them blank

## Reference

- `../../references/writing-guide.md` — SKILL.md specification (useful for doc syncing)
