#!/usr/bin/env bash
# install.sh — symlink skills from this repo into $SKILLS_HOME (default ~/.claude/skills).
#
# Usage:
#   scripts/install.sh                  install (or refresh) every skill in the repo
#   scripts/install.sh <name> ...       install only the named skill(s)
#   scripts/install.sh --list           list repo skills currently symlinked
#   scripts/install.sh --remove <name>  remove the symlink for a skill
#
# Per-skill symlinks are used instead of linking the whole repo so that other
# skills already in $SKILLS_HOME are untouched. A collision with an existing
# non-symlink entry is skipped with a warning, never overwritten.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SKILLS_HOME="${SKILLS_HOME:-$HOME/.claude/skills}"

# True if $1 is a symlink pointing into REPO_ROOT (i.e. managed by us).
is_repo_symlink() {
  [ -L "$1" ] || return 1
  case "$(readlink "$1")" in
    "$REPO_ROOT"*) return 0 ;;
    *) return 1 ;;
  esac
}

# Print relative paths (from REPO_ROOT) of every installable skill, one per line.
# Covers flat library skills (<name>/), categorized ones (skills/<category>/<name>/),
# and nested .claude/skills skill dirs. Project-scoped .claude/skills/* are NOT
# installed — Claude Code loads them directly.
repo_skill_paths() {
  for d in "$REPO_ROOT"/*/; do
    d="${d%/}"
    [ -f "$d/SKILL.md" ] || continue
    printf '%s\n' "${d#"$REPO_ROOT"/}"
  done
  if [ -d "$REPO_ROOT/skills" ]; then
    for d in "$REPO_ROOT"/skills/*/*/; do
      d="${d%/}"
      [ -f "$d/SKILL.md" ] || continue
      printf '%s\n' "${d#"$REPO_ROOT"/}"
    done
  fi
}

case "${1:-}" in
  --list)
    found=0
    while IFS= read -r rel; do
      name="${rel##*/}"
      target="$SKILLS_HOME/$name"
      if is_repo_symlink "$target"; then
        printf '%-40s -> %s\n' "$name" "$(readlink "$target")"
        found=1
      fi
    done < <(repo_skill_paths)
    [ "$found" -eq 1 ] || echo "No repo skills installed in $SKILLS_HOME"
    ;;

  --remove)
    shift
    [ $# -ge 1 ] || { echo "usage: scripts/install.sh --remove <name>" >&2; exit 1; }
    for name in "$@"; do
      target="$SKILLS_HOME/$name"
      if is_repo_symlink "$target"; then
        rm "$target"
        echo "removed $target"
      elif [ -e "$target" ]; then
        echo "skip $name: $target exists but is not managed by this repo" >&2
      else
        echo "skip $name: not installed" >&2
      fi
    done
    ;;

  *)
    mkdir -p "$SKILLS_HOME"
    installed=0
    skipped=0
    targets=()
    if [ $# -gt 0 ]; then
      # resolve requested skill names to repo-relative paths (basename match)
      all_paths=()
      while IFS= read -r p; do all_paths+=("$p"); done < <(repo_skill_paths)
      for want in "$@"; do
        matched=0
        for p in "${all_paths[@]}"; do
          if [ "${p##*/}" = "$want" ]; then
            targets+=("$p")
            matched=1
          fi
        done
        [ "$matched" -eq 1 ] || { echo "skip $want: no skill with this name in the repo" >&2; skipped=$((skipped + 1)); }
      done
    else
      while IFS= read -r p; do targets+=("$p"); done < <(repo_skill_paths)
    fi

    [ "${#targets[@]}" -gt 0 ] || { echo "no skills found in repo"; exit 0; }

    seen=","
    for rel in "${targets[@]}"; do
      name="${rel##*/}"
      src="$REPO_ROOT/$rel"
      target="$SKILLS_HOME/$name"
      case "$seen" in
        *",$name,"*)
          echo "skip $name: duplicate skill name ($rel)" >&2
          skipped=$((skipped + 1))
          continue
          ;;
      esac
      seen="$seen$name,"
      if [ ! -f "$src/SKILL.md" ]; then
        echo "skip $name: not a skill directory in the repo" >&2
        skipped=$((skipped + 1))
        continue
      fi
      if [ -e "$target" ] || [ -L "$target" ]; then
        if is_repo_symlink "$target"; then
          ln -sfn "$src" "$target"
          echo "refreshed $target"
          installed=$((installed + 1))
        else
          echo "SKIP $name: $target exists and is not managed by this repo (remove it manually if intended)" >&2
          skipped=$((skipped + 1))
        fi
      else
        ln -s "$src" "$target"
        echo "installed $target"
        installed=$((installed + 1))
      fi
    done

    echo
    echo "$installed installed/refreshed, $skipped skipped. Skills home: $SKILLS_HOME"
    ;;
esac
