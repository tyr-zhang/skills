# Skill Review Checklist

Walk every item before publishing. This is the Stage 7 gate from `skill-development-guide.md` — a skill with any unchecked "must" item is not done.

## Structure & naming (validator-enforced — confirm clean run)

- [ ] `scripts/validate_skills.sh <name>` exits 0 with no errors
- [ ] Directory name equals frontmatter `name`
- [ ] Name is lowercase-hyphen, ≤64 chars, action-oriented
- [ ] No unexpected files (no editor cruft, no leftover template artifacts)

## Description

- [ ] Third person, ≤1024 chars
- [ ] States what it does AND when to use it
- [ ] Contains concrete phrases a user would actually type
- [ ] No TODO, no vague capability words alone ("helps", "assists")

## Body

- [ ] ≤500 lines (target ~150); overflow moved to `references/`
- [ ] Imperative voice; no domain tutorial content Claude already knows
- [ ] Degrees of freedom explicit (exact steps vs. principles, per section)
- [ ] Complex workflows include a feedback loop (validate → fix → re-run)
- [ ] No TODO/FIXME placeholders

## References & scripts

- [ ] Every link in SKILL.md resolves to an existing file
- [ ] `references/` is one level deep, no reference-to-reference chains
- [ ] Scripts have usage docs (header comment or `--help`) and are executable
- [ ] `assets/` holds only files the skill actually uses

## Testing evidence

- [ ] Stage 2 baseline scenarios recorded (failures without the skill)
- [ ] Stage 5 verification recorded (compliance with the skill)
- [ ] Trigger test passed: fresh agent picks this skill for the trigger phrase
- [ ] Loopholes found during verify are closed in the final draft

## Publishing

- [ ] Installed via `scripts/install.sh` and confirmed in `~/.claude/skills/`
- [ ] Added a row to the skill index in `README.md`
- [ ] Committed
