#!/usr/bin/env bash
# validate_skills.sh — structural validation gate for skills in this repo.
#
# Usage:
#   scripts/validate_skills.sh             validate every top-level skill
#   scripts/validate_skills.sh <name> ...  validate specific skill(s)
#
# Exit codes: 0 = no errors (warnings allowed); 1 = at least one error.
# CI (.github/workflows/validate.yml) runs this with no arguments on every push/PR.

set -o pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

ERRORS=0
WARNINGS=0

err()  { ERRORS=$((ERRORS + 1));   printf 'ERROR   [%s] %s\n' "$1" "$2"; }
warn() { WARNINGS=$((WARNINGS + 1)); printf 'WARNING [%s] %s\n' "$1" "$2"; }

NAME_RE='^[a-z][a-z0-9]*(-[a-z0-9]+)*$'

# Lines between the first two '---' lines (the YAML frontmatter).
frontmatter() {
  awk 'NR == 1 && /^---[ \t\r]*$/ { infm = 1; next }
       infm && /^---[ \t\r]*$/    { exit }
       infm                       { print }' "$1"
}

# Everything after the closing '---' (the skill body).
body_after_frontmatter() {
  awk 'NR == 1 && /^---[ \t\r]*$/ { infm = 1; next }
       infm && /^---[ \t\r]*$/    { infm = 0; inbody = 1; next }
       infm                       { next }
       inbody                     { print }' "$1"
}

# Description value, folding multi-line YAML block scalars onto one line.
extract_desc() {
  printf '%s\n' "$FM" | awk '
    /^description:[ \t]*/ && !in_desc {
      in_desc = 1
      val = $0
      sub(/^description:[ \t]*/, "", val)
      if (val ~ /^[>|][0-9+-]*[ \t\r]*$/) next   # block scalar header line
      print val
      next
    }
    in_desc {
      if (/^[A-Za-z0-9_-]+:[ \t]/ || /^---/) exit   # next key or FM end
      sub(/^[ \t]+/, "")
      print
    }
  ' | tr '\n' ' ' | sed -e 's/  */ /g' -e 's/^ //' -e 's/ $//' \
      -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'\$//"
}

validate_skill() {
  skill="$1"
  SKILL="$skill/SKILL.md"

  if [ ! -s "$SKILL" ]; then
    err "$skill" "SKILL.md missing or empty"
    return
  fi

  if head -n 1 "$SKILL" | grep -q '^---[[:space:]]*$'; then
    FM="$(frontmatter "$SKILL")"
    BODY="$(body_after_frontmatter "$SKILL")"
  else
    err "$skill" "missing frontmatter (SKILL.md must start with '---')"
    FM=""
    BODY="$(cat "$SKILL")"
  fi

  # --- name (compare against the directory basename, so nested paths work) ---
  base="${skill##*/}"
  NAME="$(printf '%s\n' "$FM" | awk '/^name:[ \t]*/ { v = $0; sub(/^name:[ \t]*/, "", v); sub(/\r$/, "", v); print v; exit }' \
    | sed -e 's/[[:space:]]*#.*//' -e 's/[[:space:]]*$//' -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")"
  if [ -z "$NAME" ]; then
    err "$skill" "frontmatter has no 'name' field"
  else
    [ "$NAME" = "$base" ] || err "$skill" "frontmatter name '$NAME' does not match directory name '$base'"
    [ "${#NAME}" -le 64 ] || err "$skill" "name exceeds 64 characters (${#NAME})"
    printf '%s' "$NAME" | grep -Eq "$NAME_RE" \
      || err "$skill" "invalid name '$NAME' (lowercase letters/digits, single hyphens, starts with a letter)"
  fi

  # --- description ---
  if [ -z "$FM" ]; then
    DESC=""
  else
    DESC="$(extract_desc)"
  fi
  if [ -z "$DESC" ]; then
    err "$skill" "frontmatter has no 'description' field"
  else
    printf '%s' "$DESC" | grep -Eqi 'TODO' \
      && err "$skill" "description still contains a TODO placeholder"
    DESC_LEN="$(printf '%s' "$DESC" | wc -c | tr -d ' ')"
    [ "$DESC_LEN" -le 1024 ] \
      || err "$skill" "description too long: $DESC_LEN chars (limit 1024)"
  fi

  # --- body ---
  BODY_LINES="$(printf '%s\n' "$BODY" | grep -c '[^[:space:]]' || true)"
  [ "$BODY_LINES" -le 500 ] \
    || warn "$skill" "body is $BODY_LINES non-blank lines (limit 500, target ~150)"

  while IFS= read -r line; do
    [ -n "$line" ] && warn "$skill" "placeholder leftover: $line"
  done < <(printf '%s\n' "$BODY" | grep -nE 'TODO|FIXME' | head -10)

  while IFS= read -r link; do
    case "$link" in
      http://* | https://* | mailto:* | \#*) continue ;;
    esac
    path="${link%%#*}"
    [ -z "$path" ] && continue
    [ -e "$skill/$path" ] || warn "$skill" "broken link: $link"
  done < <(printf '%s\n' "$BODY" | grep -oE '\]\(([^)]+)\)' | sed -e 's/](//' -e 's/)$//' || true)

  if [ -d "$skill/scripts" ]; then
    while IFS= read -r shfile; do
      [ -x "$shfile" ] || warn "$skill" "script not executable: $shfile"
    done < <(find "$skill/scripts" -maxdepth 1 -type f -name '*.sh')
  fi
}

# --- discover skills ---
skills=()
if [ $# -gt 0 ]; then
  for s in "$@"; do
    if [ -f "$s/SKILL.md" ]; then
      skills+=("$s")
    else
      err "$s" "not a skill directory (no SKILL.md)"
    fi
  done
else
  for d in */; do
    d="${d%/}"
    case "$d" in .*) continue ;; esac
    [ -f "$d/SKILL.md" ] && skills+=("$d")
  done
  # project-scoped skills migrated under .claude/skills/ are validated too
  if [ -d .claude/skills ]; then
    for d in .claude/skills/*/; do
      d="${d%/}"
      [ -f "$d/SKILL.md" ] && skills+=("$d")
    done
  fi
  # categorized library skills under skills/<category>/<skill>/
  if [ -d skills ]; then
    for d in skills/*/*/; do
      d="${d%/}"
      [ -f "$d/SKILL.md" ] && skills+=("$d")
    done
  fi
fi

for s in "${skills[@]}"; do
  validate_skill "$s"
done

printf '\nChecked %d skill(s): %d error(s), %d warning(s)\n' "${#skills[@]}" "$ERRORS" "$WARNINGS"
[ "$ERRORS" -eq 0 ] || exit 1
exit 0
