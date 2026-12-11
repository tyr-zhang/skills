# Per-language scan and verify commands

Everything these tools report is a **candidate**, not a verdict — every result goes through the dynamic-reference screen in SKILL.md before it becomes a finding. Prefer tools already configured in the project (its lint config, its CI); never install anything into the user's project without asking first. When no tool exists for a language, the agent scan + grep reference-check at the bottom is the fallback for every language.

## TypeScript / JavaScript

Scan:
- `npx tsc --noEmit` — reports unused locals only when the project enables `noUnusedLocals` / `noUnusedParameters`; check tsconfig first.
- `npx eslint .` — `no-unused-vars` per the project config.
- `npx knip` — unused files, exports, dependencies. Strong candidate source, but it also flags dynamic patterns — screen its output.
- `npx ts-prune` — unused exports.
- `npx depcheck` — unused dependencies. Dependencies are out of cleanup scope; report-only.

Verify: `npx tsc --noEmit` with the project tsconfig, then the project's test command.

## Python

Scan:
- `ruff check --select F401,F841 .` — unused imports and unused local variables.
- `python -m vulture <paths>` — unused code. Treat its output as `likely`, not `certain`; reflection-heavy codebases produce false positives.
- `python -m pyflakes .` — lightweight alternative when ruff is absent.

Verify: `python -m py_compile <files>`; run the project's tests if configured.

## Go

Scan:
- `go build ./...` — unused imports and variables are compile errors in Go; the compiler does the first pass.
- `go vet ./...`
- `staticcheck ./...` — includes the `unused` check (U1000).

Verify: `go build ./... && go vet ./...`, then tests.

## Rust

Scan:
- `cargo build` / `cargo check` warnings — unused imports, functions, `dead_code`.
- `cargo clippy` for a fuller pass.
- Note: `#[allow(dead_code)]` and `#[allow(unused)]` attributes are directives — keep them, and treat the code they suppress as `uncertain`.

Verify: `cargo check`, then tests.

## Ruby / PHP / others

- RuboCop (`rubocop --lint`), PHPStan, Psalm, or whatever linter the project ships. No tool available → agent scan + grep reference-check.

## The grep reference-check (universal fallback)

- Word-boundary search: `rg -w '\b<symbol>\b'` (or `grep -rnw`) from the repo root, excluding build output, vendored, and dependency dirs.
- Exported / likely-public symbols: search the whole repo. Private symbols: the file plus its known importers.
- Also search non-code trees: templates, docs, scripts, config, CI workflows, docker-compose, IaC.
- Zero hits is candidate evidence, never a verdict — apply the dynamic-reference screen before proposing deletion.
