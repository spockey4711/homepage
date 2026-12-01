#!/bin/sh
# Prints the @playwright/test version locked in pnpm-lock.yaml, e.g. "1.65.1".
# CI runs the E2E shards in the official Playwright image of exactly this
# version (mcr.microsoft.com/playwright:v<version>-noble), so the image's
# browsers always match the installed test runner, also after Dependabot bumps
# it. Fails unless the lockfile holds exactly one version.
set -eu

lockfile="${1:-pnpm-lock.yaml}"
versions="$(sed -n "s/^  '@playwright\/test@\([0-9][^']*\)':\$/\1/p" "$lockfile" | sort -u)"
count="$(printf '%s' "$versions" | grep -c . || true)"
if [ "$count" -ne 1 ]; then
  echo "playwright-version: expected one @playwright/test version in $lockfile, found $count" >&2
  exit 1
fi
printf '%s\n' "$versions"
