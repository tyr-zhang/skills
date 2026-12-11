---
name: cleaning-up-code
description: Cleans up dead code, unused imports/variables/exports, debug leftovers (console.log, print, debugger), commented-out code blocks, and redundant or stale comments, in a scan → graded report → confirm → clean → verify loop, for any language (TypeScript/JavaScript, Python, Go, Rust, and others). Use when the user says 清理代码, 清除没用的代码, 清理死代码, 删除没用的注释, 清理一下代码, clean up dead code, remove unused code, clean up this file/module/branch, or asks what can be deleted after a refactor (e.g. 刚重构完，看看有什么可以删的) — even without the word cleanup. Do NOT use for formatting or lint-style fixes, rewriting or refactoring logic, pruning package dependencies, or bulk renaming.
---

# Cleaning Up Code

## Overview

Remove dead weight from a codebase — unused imports and symbols, debug leftovers, commented-out code, redundant or stale comments — in a five-phase loop: **scan → graded report → confirm → clean → verify**. The core discipline: "no static references" is NOT "dead". Every candidate passes the dynamic-reference screen before it may be proposed, and nothing is deleted before the user confirms the graded report.

## When to Use This Skill

Use for: 清理代码 / 清除没用的代码 / 清理死代码 / 删除没用的注释 / clean up dead code / remove unused code / clean up this module, and for "what can we delete now?" questions after a refactor.

Not for: formatting or lint-style fixes, rewriting or refactoring logic, pruning package dependencies, renaming.

## Important

1. **"No static references" ≠ "dead".** Run the dynamic-reference screen (below) on every candidate before proposing deletion. A registry entry, entry point, or reflection target with zero grep hits is still live code.
2. **Nothing is deleted before confirmation.** Even for imperative prompts ("直接弄干净", "都删掉"): scan first, present the graded report, get one confirmation, then clean. The report is the confirmation ask — make it a single round-trip, not a questionnaire. Confirmation comes only from the user or the calling agent — never self-granted. If no confirmation channel exists (you are a subagent or background run), stop at the report and return it.
3. **Confidence ladder.** Tag every finding `certain` / `likely` / `uncertain`. Whole-file deletions are at most `uncertain` and need per-file confirmation.
4. **Git is the undo button.** Record `git rev-parse HEAD` (or the VCS equivalent) before starting. If the scope contains uncommitted changes you did not just make for this cleanup, stop and ask before touching anything.
5. **Tool output is candidates, not verdicts.** knip, vulture, eslint, ts-prune, staticcheck and friends speed up the scan, but every tool finding goes through the same dynamic-reference screen as your own candidates.

## Workflow

1. **Scope & baseline.** Confirm scope if ambiguous: whole repo, or named files/dirs. Respect a narrowed scope strictly — findings outside it become out-of-scope notes, never edits. Record HEAD and `git status`; warn about foreign uncommitted changes in scope.
2. **Gather candidates.** (a) If project tools exist and run cheaply, run them (see references/language-tools.md). (b) Scan all five categories yourself:
   - unused imports / variables
   - unused symbols (functions, classes, consts) — private and exported
   - debug leftovers — console.log / print / debugger / dd / var_dump in library code
   - commented-out code (comment markers around code-shaped lines)
   - redundant or stale comments (see Comment classes)
3. **Reference-screen every candidate.** For each symbol: word-boundary search across the whole repo (exported and likely-public symbols) or file + importers (private symbols). Then apply the dynamic-reference screen. Assign confidence:
   - `certain` — private symbol with zero references and no screen hit; unused import; debug leftover in non-entry code; commented-out code.
   - `likely` — exported symbol with zero static references (may be consumed by other repos, services, or CLI users).
   - `uncertain` — any dynamic-reference screen hit; whole files.
4. **Classify comments.** Directive → keep. Constraint → keep. Stale → finding (the finding targets the comment, never the live code under it). Restating → finding.
5. **Report and confirm.** One table grouped by confidence: file:line, category, evidence (what you grepped, what the tool said). Show dynamic-reference survivors as "kept by design" so the user sees they were considered. Batch-OK is fine for `certain` items; `likely`, `uncertain`, and whole files need per-item confirmation. In a subagent or background run with no one to confirm, do not apply anything — end your turn with the report and let the caller decide.
6. **Clean.** Apply confirmed deletions file by file. Keep the diff pure deletions — no reformatting, renames, or logic edits while cleaning. After applying, **re-scan for cascades** (a deleted caller orphans its helper; a deleted export orphans its importer). Loop until stable, max 2 extra passes.
7. **Verify.** Run the build/tests if available; otherwise the cheapest equivalent (tsc --noEmit, python -m py_compile, go vet, node --check). If nothing can verify, say so plainly and suggest reviewing the diff. On failure: fix and re-run before reporting done.
8. **Summarize.** Per-category counts, files touched, verification result, and the HEAD/diff range so revert is one command.

## Dynamic-reference screen (keep-list)

A candidate with any of these stays out of the deletion set — report it as "kept by design" or `uncertain`:

- Entries in dispatch tables / registries / string-keyed maps consumed by iteration or name lookup (`handlers[type]`, `tools[name]`, getattr, reflection).
- Framework and runtime entry points: `main`, `handler`, `index`, `__main__` blocks, magic/dunder methods, lifecycle hooks, framework naming conventions.
- Names referenced from non-code: templates, config files, docs, scripts, CI workflows, docker-compose, IaC.
- Re-exported names (barrel files, `__init__.py` re-exports) — check the barrel's consumers, not just the definition.
- Config/env-driven or string-built identifiers.

**Config-absence trap.** A comment saying "dispatched by name from config.yaml" is evidence of dynamic dispatch even when config.yaml is not in the repo — runtime config commonly lives outside the repo. The registry pattern itself is the evidence. Never "debunk" a dispatch claim because the referenced file is absent.

**Entry-script output.** print/log statements inside `__main__` blocks and CLI entry scripts are intentional output, not debug leftovers.

## Comment classes

| Class | Example | Action |
|---|---|---|
| Directive | `# noqa: E501`, `// eslint-disable-next-line`, `// @ts-ignore`, `// prettier-ignore`, `# type: ignore` | Keep. Remove only if the suppressed issue is resolved in this same pass. |
| Constraint | "retry must exceed the gateway's 30s timeout, see GH-1234"; "keys are ASCII, values may contain braces — escaped upstream" | Keep. Non-obvious invariants and links are load-bearing. |
| Stale | "remove after QA sign-off (signed off 2024-03-01)"; "remove once migration completes (completed 2023-11)" on live code | Finding: remove or rewrite the comment. Verify the condition is truly past before claiming stale; when unsure, `uncertain`. |
| Restating | "// get the user" above `getUser()` | Finding: delete. |

## Pitfalls

- **Whole files.** Rank lowest confidence. Before proposing: search the file/dir name across CI configs, Makefiles, package.json scripts, docs, docker and cron entries. External invocation (CI, cron, another repo, manual use) cannot be ruled out from repo grep alone.
- **Unmarked dead symbols.** The absence of a deprecation marker never hides a finding — every zero-reference symbol is reported; markers only raise confidence. Do not silently keep "possible" utilities: list them and let the user decide.
- **Exports with external consumers.** A published package's exports are `likely`, never `certain`.
- **Scope creep.** Cleaning is deletion-only. Formatting, naming, and logic changes belong to a different task.
- **Cascade blindness.** One pass is never enough: re-scan after applying (Workflow step 6).

## References

- [Per-language scan and verify commands](references/language-tools.md)
