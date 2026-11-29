#!/usr/bin/env bash
# Uptime monitor for the live site (docs/DEPLOY.md, "Health-Check und Uptime"),
# run by .github/workflows/uptime.yml. Two checks:
#   site    the home page answers 200 with the owner's name, /api/health
#           answers with a status; a failure opens or updates the issue
#           labelled "uptime", a pass closes it.
#   strava  /api/health says "ok"; "degraded" (stale Strava cache) opens or
#           updates the issue labelled "strava", "ok" closes it.
# Cloudflare may challenge the runner's IP instead of passing the request on.
# That says nothing about the site, so it is logged as such and leaves the
# issues alone.
#
# Usage: scripts/uptime.sh site|strava
# Env:   BASE_URL  default https://yannikwuenker.de
#        REPORT    1 to open, comment and close issues with gh (needs GH_TOKEN
#                  and GH_REPO); anything else only prints, for a local run.
set -euo pipefail

MODE=${1:?usage: uptime.sh site|strava}
BASE_URL=${BASE_URL:-https://yannikwuenker.de}
REPORT=${REPORT:-0}
EXPECT_TEXT="Yannik Wünker"
# A normal browser's User-Agent: Cloudflare challenges obvious bots sooner.
USER_AGENT="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
BACKOFF=(10 30)

WORK=$(mktemp -d "${TMPDIR:-/tmp}/uptime.XXXXXX")
trap 'rm -rf "$WORK"' EXIT

log() { printf '%s\n' "$*" >&2; }

# Annotations show up on the run page; locally they are plain lines.
annotate() {
  local level=$1
  shift
  if [[ ${GITHUB_ACTIONS:-} == true ]]; then
    printf '::%s::%s\n' "$level" "$*"
  else
    printf '%s: %s\n' "$level" "$*" >&2
  fi
}

# Was this response a Cloudflare challenge page rather than the site?
is_challenge() {
  local status=$1 headers=$2 body=$3
  grep -qi '^cf-mitigated: *challenge' "$headers" && return 0
  [[ $status == 403 || $status == 429 || $status == 503 ]] &&
    grep -qiE 'Just a moment|challenge-platform|cf-chl' "$body"
}

# fetch <path>: sets STATUS (HTTP code, 000 without an answer), BODY (a file)
# and CHALLENGED. Tries once and retries twice with backoff while the answer
# is not a 200.
fetch() {
  local path=$1 attempt
  BODY="$WORK/body" HEADERS="$WORK/headers"
  for attempt in 0 1 2; do
    if ((attempt > 0)); then
      log "  retry ${attempt} in ${BACKOFF[attempt - 1]} s"
      sleep "${BACKOFF[attempt - 1]}"
    fi
    STATUS=$(curl -sS --max-time 20 --compressed \
      -A "$USER_AGENT" -H 'Accept-Language: de-DE,de;q=0.9' \
      -D "$HEADERS" -o "$BODY" -w '%{http_code}' "${BASE_URL}${path}" ||
      true)
    STATUS=${STATUS:-000}
    CHALLENGED=false
    is_challenge "$STATUS" "$HEADERS" "$BODY" && CHALLENGED=true
    log "GET ${path}: HTTP ${STATUS}$([[ $CHALLENGED == true ]] && echo ', Cloudflare challenge')"
    [[ $STATUS == 200 ]] && return 0
  done
  return 0
}

# Outcome of a check: pass, fail or unknown (challenged), with a reason.
OUTCOME=pass
PROBLEMS=()
fail() {
  OUTCOME=fail
  PROBLEMS+=("$1")
  annotate error "$1"
}
# A challenge only matters while nothing has failed for real.
challenged() {
  [[ $OUTCOME == pass ]] && OUTCOME=unknown
  annotate warning "Cloudflare challenged ${1}; the site itself was not reached."
}

check_site() {
  fetch /
  if [[ $CHALLENGED == true ]]; then
    challenged /
  elif [[ $STATUS != 200 ]]; then
    fail "/ answered HTTP ${STATUS} after 3 attempts."
  elif ! grep -q "$EXPECT_TEXT" "$BODY"; then
    fail "/ answered 200, but without \"${EXPECT_TEXT}\" in the HTML."
  fi

  fetch /api/health
  if [[ $CHALLENGED == true ]]; then
    challenged /api/health
    return
  elif [[ $STATUS != 200 ]]; then
    fail "/api/health answered HTTP ${STATUS} after 3 attempts."
    return
  fi
  HEALTH=$(jq -c . "$BODY" 2>/dev/null) || {
    fail "/api/health answered 200, but not with JSON."
    return
  }
  log "  ${HEALTH}"
  case $(jq -r '.status' <<<"$HEALTH") in
    ok) ;;
    # The app runs; the stale cache is the daily strava check's business.
    degraded) annotate notice "/api/health is degraded (Strava cache), the site is up." ;;
    *) fail "/api/health reports status $(jq -r '.status' <<<"$HEALTH")." ;;
  esac
}

check_strava() {
  fetch /api/health
  if [[ $CHALLENGED == true ]]; then
    challenged /api/health
    return
  fi
  # An unreachable app is the uptime check's issue, not this one.
  if [[ $STATUS != 200 ]] || ! HEALTH=$(jq -c . "$BODY" 2>/dev/null); then
    OUTCOME=unknown
    annotate warning "/api/health unreachable (HTTP ${STATUS}); see the uptime check."
    return
  fi
  log "  ${HEALTH}"
  if [[ $(jq -r '.status' <<<"$HEALTH") == degraded ]]; then
    fail "The Strava cache is stale or missing: $(jq -c '.strava' <<<"$HEALTH")"
  fi
}

# report <label> <title> <description>: opens or comments on the open issue
# with that label on failure, closes it on a pass, leaves it on unknown.
report() {
  local label=$1 title=$2 description=$3 run_url number body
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
          --description "Opened and closed by the uptime workflow" --force >/dev/null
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

case $MODE in
  site)
    check_site
    report uptime "Site down: ${BASE_URL}" "The uptime check of ${BASE_URL} failed:"
    ;;
  strava)
    check_strava
    report strava "Strava cache stale on ${BASE_URL}" \
      "/api/health on ${BASE_URL} is degraded: the Strava sync has not completed for more than 13 hours (docs/STRAVA.md)."
    ;;
  *)
    log "usage: uptime.sh site|strava"
    exit 64
    ;;
esac

if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
  {
    echo "### ${MODE}: ${OUTCOME}"
    for p in ${PROBLEMS[@]+"${PROBLEMS[@]}"}; do echo "- ${p}"; done
  } >>"$GITHUB_STEP_SUMMARY"
fi
log "Outcome: ${OUTCOME}"
# With REPORT=1 the issue is the alert: the run stays green, so an outage
# does not also send a failed-run mail every 15 minutes. A local run exits
# non-zero on a failure.
[[ $REPORT == 1 || $OUTCOME != fail ]]
