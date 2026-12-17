#!/usr/bin/env bash
# Vercel "Ignored Build Step" for this monorepo.
# Usage (from the project's root directory, e.g. apps/web): bash ../../scripts/vercel-ignore.sh <paths...>
# Exit 0 = skip the build (nothing under <paths> changed), exit 1 = build.
# Compares with the last deployed commit when Vercel gives one and it is in the clone,
# otherwise with the previous commit.
base="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [ -z "$base" ] || ! git cat-file -e "${base}^{commit}" 2>/dev/null; then
  base="HEAD^"
fi
if ! git cat-file -e "${base}^{commit}" 2>/dev/null; then
  echo "No earlier commit to compare with: building."
  exit 1
fi
if git diff --quiet "$base" HEAD -- "$@"; then
  echo "No changes under: $* (since ${base}). Skipping build."
  exit 0
fi
echo "Changes found under: $* (since ${base}). Building."
exit 1
