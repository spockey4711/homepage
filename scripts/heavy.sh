#!/bin/sh
# Runs a heavy command (build, E2E) so the machine stays usable when several
# agents work in parallel worktrees:
#   scripts/heavy.sh <lock> [--nice] <command...>
# Locally the command waits for a machine-wide lock (one build and one E2E suite
# at a time, across all worktrees) and --nice lowers its CPU priority. Only on
# macOS (the shared dev machine) with flock installed (brew install flock); CI,
# Linux and Docker builds (busybox flock has no -w) run the command directly.
set -eu

lock=$1
shift
nice=""
if [ "${1:-}" = "--nice" ]; then
  nice="nice -n 10"
  shift
fi

if [ -n "${CI:-}" ] || [ "$(uname)" != Darwin ] || ! command -v flock >/dev/null 2>&1; then
  exec "$@"
fi

dir=/tmp/claude/locks
mkdir -p "$dir"
file="$dir/$lock.lock"
if ! flock -n "$file" true 2>/dev/null; then
  echo "heavy.sh: waiting for the $lock lock (another worktree is running one)" >&2
fi
# shellcheck disable=SC2086
exec flock -w 1800 "$file" $nice "$@"
