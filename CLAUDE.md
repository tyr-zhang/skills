# Skills Repository

Personal Claude Code skill library and skill-development workspace. Two skill scopes live here:

- **Library skills** — daily-use skills, installed into `~/.claude/skills/` via `scripts/install.sh`. Two accepted locations: flat top-level `<name>/` directories, or categorized `skills/<category>/<skill>/` directories (category = one of development / design / office / infrastructure; a skill's category follows what the skill *does*, not its output format). The repository is the single source of truth; never edit `~/.claude/skills/` directly.
- **Migrated skills** — `.claude/skills/`, project-scoped skills imported from the internal skills-master toolchain. CI validates them like any other skill; they are not scaffold-managed (do not regenerate or rename them through `new_skill.sh`).

The main body of this document is the **skill development lifecycle**. Follow it for every new or edited skill; `guides/` holds the expanded detail.

---

## The lifecycle (norms and gates)

### Stage 1 — Intake: decide whether a skill is the right tool

A skill is for repeatable workflows with real trigger scenarios. Project-wide rules belong in a project `CLAUDE.md`; deterministic transformations belong in a script (a thin skill may wrap it); one-offs and well-documented standards belong nowhere.

Before anything else, capture in writing:

1. What the skill enables Claude to do
2. When it should trigger — the exact phrases a user would type
3. Inputs and outputs (formats, examples)
4. Success criteria

**Gate: the four answers exist and a skill (not a rule/script) is still the right home.**

### Stage 2 — Baseline test (RED)

Before writing any content, watch an agent fail without the skill:

- Write 2–3 pressure scenarios from the trigger phrases captured in Stage 1.
- Run each in a **fresh subagent** with no access to the skill.
- Record the failures verbatim — wrong approach, missed steps, rationalizations.

The recorded failures are the specification; the skill's job is to eliminate exactly them. Skip only for trivially mechanical skills.

**Gate: baseline evidence recorded.**

### Stage 3 — Scaffold

Always `scripts/new_skill.sh <name>` — never hand-create the structure. The script enforces naming:

- Directory name == frontmatter `name`
- Lowercase letters/digits, single hyphens between segments, 1–64 chars, starts with a letter
- Action-oriented, gerund preferred (`processing-pdfs`, not `pdf-helper`)

**Gate: scaffold created by the script, not by hand.**

### Stage 4 — Draft

Fill the template; resolve every TODO. Writing norms:

- **Voice.** Imperative. Capture only what is non-obvious and proven — not a domain tutorial.
- **Lean body.** ≤500 lines (target ~150). Push detail out: reference material → `references/*.md` (linked from SKILL.md, one level deep), automation → `scripts/`, static files → `assets/`.
- **Degrees of freedom, explicit.** Exact scripts/steps for mechanical work; decision points where judgment is required; principles and examples for open-ended work.
- **Feedback loops.** Complex workflows embed validate → fix → re-run steps when output quality is checkable.
- **Language.** Body in English. Chinese trigger phrases (in the description and quoted in the body) are trigger data, not prose — keep them verbatim so the skill still triggers for Chinese-speaking users.
- **Description = the trigger.** Third person, ≤1024 chars: what it does + when to use, with concrete phrases a user would type. This is the only frontmatter field that controls triggering.

**Gate: all TODOs resolved; description follows the formula.**

### Stage 5 — Verify (GREEN)

- Re-run the exact Stage 2 scenarios in a fresh subagent **with** the skill; record compliance.
- When the agent still fails or rationalizes: close the loophole in the skill wording and re-verify. Repeat until clean.
- Trigger test: a fresh agent given a bare trigger phrase must pick this skill.

**Gate: verification evidence recorded; loopholes closed.**

### Stage 6 — Validate

`scripts/validate_skills.sh <name>` must exit 0. With no arguments it checks every library skill **and** everything under `.claude/skills/`. CI runs the same command on every push/PR. Errors block; warnings are advisory — each one must be justified or fixed.

**Gate: clean run, exit 0.**

### Stage 7 — Review & publish

1. Walk `guides/review-checklist.md` item by item.
2. Library skills: add a row to the README skill index.
3. Commit.
4. Install: `scripts/install.sh [name]` (per-skill symlinks; never touch `~/.claude/skills/` manually).

**Gate: checklist complete, committed, installed.**

---

## Editing existing skills

Any edit — wording sharpening, loophole closing, scope change — re-enters the lifecycle at Stage 5 with the same scenario suite, then passes Stages 6–7. Migrated skills under `.claude/skills/` follow the same gates for edits, except Stage 3 (they keep their original structure).

## Detail and templates

- Rules tables, good/bad description examples: `guides/skill-development-guide.md`
- Pre-publish checklist: `guides/review-checklist.md`
- Scaffold template: `templates/skill-template/SKILL.md`
