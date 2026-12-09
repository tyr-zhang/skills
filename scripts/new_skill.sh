#!/usr/bin/env bash
# new_skill.sh — scaffold a new skill from templates/skill-template.
#
# Usage: scripts/new_skill.sh <name>
#
# Naming rules: lowercase letters/digits with single hyphens, 1-64 chars,
# must start with a letter (e.g. processing-pdfs). The generated SKILL.md
# contains TODOs that are yours to resolve before publishing.
# See guides/skill-development-guide.md for the full lifecycle.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ $# -ne 1 ]; then
  echo "usage: scripts/new_skill.sh <name>" >&2
  exit 1
fi

NAME="$1"

if [ "${#NAME}" -gt 64 ]; then
  echo "error: name exceeds 64 characters (${#NAME})" >&2
  exit 1
fi

if ! printf '%s' "$NAME" | grep -Eq '^[a-z][a-z0-9]*(-[a-z0-9]+)*$'; then
  echo "error: invalid skill name '$NAME'" >&2
  echo "  required: lowercase letters/digits, single hyphens between segments, starts with a letter" >&2
  echo "  examples: processing-pdfs, ceb-log-inspection" >&2
  exit 1
fi

if [ -e "$REPO_ROOT/$NAME" ]; then
  echo "error: '$NAME' already exists in the repo" >&2
  exit 1
fi

mkdir "$REPO_ROOT/$NAME"
cp -R "$REPO_ROOT/templates/skill-template/." "$REPO_ROOT/$NAME/"
mv "$REPO_ROOT/$NAME/SKILL.md.template" "$REPO_ROOT/$NAME/SKILL.md"

echo "Scaffolded skill: $NAME/"
echo
echo "Next steps (guides/skill-development-guide.md):"
echo "  1. If you skipped the baseline test (RED), run 2-3 pressure scenarios in a fresh subagent first"
echo "  2. Fill in $NAME/SKILL.md — resolve every TODO"
echo "  3. Verify with the same scenarios (GREEN), then: scripts/validate_skills.sh $NAME"
echo "  4. Walk guides/review-checklist.md, commit, then: scripts/install.sh $NAME"
