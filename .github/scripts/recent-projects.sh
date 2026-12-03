#!/usr/bin/env bash
# Rewrites the block between the RECENT_PROJECTS markers in README.md
# with the public repositories that received a push most recently.
set -euo pipefail

USER_NAME="${GITHUB_REPOSITORY_OWNER:-Timttbe}"
LIMIT=5

list=$(gh api "users/${USER_NAME}/repos?per_page=100&sort=pushed" --jq "
  map(select(.fork == false and .private == false and .name != \"${USER_NAME}\"))
  | .[:${LIMIT}]
  | .[]
  | \"- [\(.name)](\(.html_url))\"
    + (if .description then \": \(.description)\" else \"\" end)
    + \" · \(.pushed_at | fromdateiso8601 | strftime(\"%b %Y\"))\"
")

awk -v list="$list" '
  /<!-- RECENT_PROJECTS:START -->/ { print; print list; skip = 1; next }
  /<!-- RECENT_PROJECTS:END -->/   { skip = 0 }
  !skip
' README.md > README.tmp

mv README.tmp README.md
