---
name: skill-publisher
description: Publish a skill to the marketplace by running pre-publish validation, bumping the version number, updating marketplace.json registration, and generating a commit/push guide. Use whenever the user says "发布 skill/发布技能/上线 skill/publish skill/marketplace 注册/注册到 marketplace", wants to release a new skill or a new version, or needs to update marketplace.json. Do NOT use for creating skills (use skill-creator) or for generating docs (use skill-doc-generator).
metadata:
  pattern: pipeline
  steps: "4"
  author: skills-master
  version: 1.0.0
trigger-words: "发布+skill、发布+技能、上线+skill、publish+skill、marketplace+注册、注册+到+marketplace"
---

# Skill Publisher

Publish a skill to the marketplace. Pipeline pattern, 4 steps with checkpoints.

## Important

- **Modifies marketplace.json**: this is the only skill that modifies marketplace.json
- **Validation required before publishing**: if any error-level rule fails, publishing is blocked
- **Version number must be bumped**: re-publishing with the same version number is not allowed

## Workflow

### Step 1 — Pre-publish Validation

Ask the user:
1. Path of the skill to publish
2. Path of marketplace.json (defaults to `.codebuddy-plugin/marketplace.json` at the repo root)
3. Version change type: `patch` (bug fixes) / `minor` (new features) / `major` (breaking changes)

Invoke `skill-validator` to run the validation:

```bash
node <this-skill-dir>/../../../skills/skill-validator/scripts/quick_validate.js <skill-path>
```

**Checkpoint**:
- If there are any errors → **stop**, and tell the user to fix them first: "the skill has N errors; they must be fixed before publishing"
- If only warnings/info → notify but allow continuing; ask the user whether to ignore them

### Step 2 — Version Bump

Read the skill's frontmatter `metadata.version` and bump it by type:
- `patch`: 1.0.0 → 1.0.1
- `minor`: 1.0.0 → 1.1.0
- `major`: 1.0.0 → 2.0.0

**Checkpoint**: present the old and new version numbers; only change them after user confirmation.

### Step 3 — Update marketplace.json

Invoke `publish.js`:

```bash
node <this-skill-dir>/scripts/publish.js <skill-path> --marketplace <marketplace.json> --bump <patch|minor|major>
```

The script:
1. Reads the skill frontmatter and updates `metadata.version`
2. Writes SKILL.md back
3. Reads marketplace.json:
   - If the skill already exists: updates `version` + `description` + `keywords`
   - If it is a new skill: appends it to the `plugins` array, with `source` pointing to the relative path
4. Writes marketplace.json back

### Step 4 — Commit Guide

Output a git commit guide (do not commit automatically):

```bash
# Suggested commit commands
git add <skill-path>/SKILL.md <marketplace-path>
git commit -m "chore(skill-master): bump <skill-name> to <new-version>

- <change summary>
"
git push

# WorkBuddy automatically scans marketplace.json
# Reopen the Expert Center to see the new entry and confirm the skill is loaded
```

## Pitfalls

- **Never let errors slide**: there must be 0 errors before publishing; warnings can be ignored but fixing them is recommended
- **Don't forget to bump the version**: the marketplace will not refresh for the same version number
- **marketplace.json format**: keep 2-space indentation; do not break the JSON
- **source path is relative**: `source` in marketplace.json is a path relative to the repo root, not an absolute path
- **No automatic git push**: output the guide only; the user runs it manually (to avoid accidental pushes)

## References

- `../../references/writing-guide.md` — frontmatter version number conventions
