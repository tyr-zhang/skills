# Skills

Personal Claude Code skill library. Each top-level directory containing a `SKILL.md` is a skill; this repository is the single source of truth and skills are symlinked into `~/.claude/skills/`.

## Quick start

```bash
git clone git@github.com:tyr-zhang/skills.git
cd skills
scripts/install.sh          # symlink all skills into ~/.claude/skills/
```

Other install commands:

```bash
scripts/install.sh --list            # what is installed from this repo
scripts/install.sh --remove <name>   # uninstall one skill
```

## Creating a skill

```bash
scripts/new_skill.sh my-skill-name    # scaffold from the template
# ... follow guides/skill-development-guide.md (7-stage lifecycle) ...
scripts/validate_skills.sh my-skill-name
scripts/install.sh my-skill-name
```

Read `guides/skill-development-guide.md` before your first skill. It covers when a skill is the right tool, the baseline/verify test loop, and the writing rules (naming, descriptions, progressive disclosure).

## Repository layout

| Path | Purpose |
|------|---------|
| `<name>/` | One library skill per directory (flat layout, must contain `SKILL.md`). |
| `skills/<category>/<skill>/` | Categorized library skills (dev / design / docs / writing). |
| `.claude/skills/` | Project-scoped skills migrated from the internal skills-master toolchain. |
| `guides/skill-development-guide.md` | The standard development lifecycle. |
| `guides/review-checklist.md` | Pre-publish review gates. |
| `templates/skill-template/` | Skeleton used by `new_skill.sh`. |
| `scripts/` | Repo tooling + shared runtime library (`scripts/lib/`). |
| `.github/workflows/validate.yml` | CI — validates every push/PR. |

## Skill index

| Skill | Description |
|-------|-------------|
| pptx-writer (skills/design/) | Create, edit, and read .pptx/.potx presentations with a pluggable brand/scenario template system (9 templates) |
| html-pptx-writer (skills/design/) | Presentation decks as a single self-contained HTML file — same 9 templates, keyboard navigation, print-to-PDF, zero dependencies |
| cleaning-up-code (skills/development/) | Dead-weight cleanup for any language — unused imports/symbols, debug leftovers, commented-out code, stale comments — via a dynamic-reference screen, graded report, explicit confirmation gate, cascade re-scan, and build/test verification |
| agent-pwd (skills/infrastructure/) | Run actions with stored credentials (SSH, SQL, Redis, env injection, web form fill) through the agent-pwd credential-proxy CLI without ever seeing plaintext secrets |

## Migrated skills (`.claude/skills/`)

Skill-development toolchain imported from the internal skills-master repo. Project-scoped: active when working in this repository.

| Skill | Purpose |
|-------|---------|
| skill-creator | Create new skills from scratch (interview-driven, scaffolds scripts/references/assets) |
| skill-description-optimizer | Optimize skill descriptions for trigger accuracy |
| skill-doc-generator | Generate README/documentation for a skill |
| skill-evaluator | Run LLM-based evals and benchmarks for a skill |
| skill-publisher | Publish a skill to a marketplace |
| skill-refactor | Fix issues found by validation/evaluation |
| skill-scout | Search and audit skills across marketplaces |
| skill-test-generator | Generate test cases for a skill |
| skill-validator | Structural compliance lint (frontmatter, naming, links) |
