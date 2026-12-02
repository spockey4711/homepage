# shellcheck shell=bash
# One open GitHub issue per label while a check fails, sourced by scripts/uptime.sh
# and scripts/ci-report.sh (not run on its own).
#
# report <label> <title> <description> <label description>
#   OUTCOME fail     opens an issue with that label, or comments on the open one
#   OUTCOME pass     closes the open issue with that label
#   OUTCOME unknown  leaves the issues alone
# Reads OUTCOME, PROBLEMS (one line each), REPORT (1 to touch issues with gh, needs
# GH_TOKEN and GH_REPO; anything else only logs) and the caller's log().

report() {
  local label=$1 title=$2 description=$3 label_description=$4 run_url number body
  run_url="${GITHUB_SERVER_URL:-https://github.com}/${GH_REPO:-}/actions/runs/${GITHUB_RUN_ID:-}"
  if [[ $REPORT != 1 ]]; then
    log "Outcome: ${OUTCOME} (REPORT != 1, issues untouched)"
    return
  fi
  number=$(gh issue list --label "$label" --state open --limit 1 \
    --json number --jq '.[0].number // empty')
  case $OUTCOME in
    fail)
      body=$(printf '%s\n\n' "$description" "$(printf -- '- %s\n' "${PROBLEMS[@]}")" "Run: ${run_url}")
      if [[ -n $number ]]; then
        gh issue comment "$number" --body "$body"
        log "Commented on #${number}."
      else
        gh label create "$label" --color B60205 \
          --description "$label_description" --force >/dev/null
        gh issue create --title "$title" --label "$label" --body "$body"
      fi
      ;;
    pass)
      if [[ -n $number ]]; then
        gh issue close "$number" --comment "Recovered: the check passes again. Run: ${run_url}"
        log "Closed #${number}."
      fi
      ;;
    unknown) log "Outcome unknown, issues untouched." ;;
  esac
}
