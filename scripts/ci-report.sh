#!/usr/bin/env bash
# Alert for the full CI run on main (.github/workflows/ci.yml, job "report";
# docs/QUALITAET.md, "CI in zwei Stufen"). Pull requests only run the E2E core,
# so the full matrix after a merge, at night or by hand is the first to see a
# failure in another day phase, viewport or browser. While it fails, one issue
# labelled "ci-main" stays open and collects a comment per failing run; the
# next green full run closes it. A cancelled job (a newer run took over) says
# nothing and leaves the issue alone. The issue logic is shared with
# scripts/uptime.sh (scripts/issue-report.sh).
#
# Usage: NEEDS='{"e2e":{"result":"failure"},...}' scripts/ci-report.sh
# Env:   NEEDS   the `needs` context of the job as JSON (toJSON(needs))
#        EVENT   what started the run (push, schedule, workflow_dispatch)
#        REPORT  1 to open, comment and close issues with gh (needs GH_TOKEN
#                and GH_REPO); anything else only prints.
set -euo pipefail

NEEDS=${NEEDS:?NEEDS must hold the needs context as JSON}
EVENT=${EVENT:-unknown}
REPORT=${REPORT:-0}

log() { printf '%s\n' "$*" >&2; }

# shellcheck source=scripts/issue-report.sh
. "$(dirname "$0")/issue-report.sh"

OUTCOME=pass
PROBLEMS=()
while IFS=$'\t' read -r job result; do
  log "${job}: ${result}"
  case $result in
    success | skipped) ;;
    failure)
      OUTCOME=fail
      PROBLEMS+=("Job \"${job}\" failed.")
      ;;
    *) [[ $OUTCOME == pass ]] && OUTCOME=unknown ;;
  esac
done < <(jq -r 'to_entries[] | "\(.key)\t\(.value.result)"' <<<"$NEEDS")

report ci-main "CI failing on main" \
  "The full CI run on main (${EVENT}) failed. Pull requests only run the E2E core, so check the day phases, viewports and browsers they skip (docs/QUALITAET.md, \"CI in zwei Stufen\"):" \
  "Opened and closed by the CI workflow"

if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
  {
    echo "### Full run on main: ${OUTCOME}"
    for p in ${PROBLEMS[@]+"${PROBLEMS[@]}"}; do echo "- ${p}"; done
  } >>"$GITHUB_STEP_SUMMARY"
fi
log "Outcome: ${OUTCOME}"
