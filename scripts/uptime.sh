#!/usr/bin/env bash
# Uptime monitor for the live site (docs/DEPLOY.md, "Health-Check und Uptime"),
# run by .github/workflows/uptime.yml and, for "headers", by
# .github/workflows/deploy.yml after every deploy. Four checks:
#   site    the home page answers 200 with the owner's name, /api/health
#           answers with a status; a failure opens or updates the issue
#           labelled "uptime", a pass closes it.
#   strava  /api/health says "ok"; "degraded" (stale Strava cache) opens or
#           updates the issue labelled "strava", "ok" closes it.
#   headers the response headers match deploy/security-headers.json (the
#           paths listed there plus one /_next/static asset) and http
#           redirects to https; a mismatch opens or updates the issue
#           labelled "headers", a match closes it.
#   aktualitaet  no time-bound fact on the site was last checked more than
#           90 days ago (docs/QUALITAET.md, K5; `pnpm test:aktualitaet` in
#           this checkout, no request to the site); due facts open or update
#           the issue labelled "aktualitaet" with the list, none closes it.
# Cloudflare may challenge the runner's IP instead of passing the request on.
# That says nothing about the site, so it is logged as such and leaves the
# issues alone.
#
# Usage: scripts/uptime.sh site|strava|headers|aktualitaet
# Env:   BASE_URL  default https://yannikwuenker.de
#        ENVIRONMENT  production (default) or beta: which header set of
#                  deploy/security-headers.json applies
#        REPORT    1 to open, comment and close issues with gh (needs GH_TOKEN
#                  and GH_REPO); anything else only prints, for a local run.
set -euo pipefail

MODE=${1:?usage: uptime.sh site|strava|headers|aktualitaet}
BASE_URL=${BASE_URL:-https://yannikwuenker.de}
ENVIRONMENT=${ENVIRONMENT:-production}
HEADERS_FILE=${HEADERS_FILE:-$(dirname "$0")/../deploy/security-headers.json}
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

# header_value <headers file> <name>: the value of that header in the last
# response block (a proxy may prepend its own), without the trailing CR.
# Repeated headers come back joined with ", ", so a duplicate is a mismatch.
header_value() {
  awk -v name="$(tr '[:upper:]' '[:lower:]' <<<"$2")" '
    /^HTTP\// { n = 0; value = ""; next }
    {
      sub(/\r$/, "")
      i = index($0, ":")
      if (i == 0) next
      if (tolower(substr($0, 1, i - 1)) != name) next
      v = substr($0, i + 1)
      sub(/^[ \t]+/, "", v)
      value = (n++ ? value ", " : "") v
    }
    END { if (n) print value; else exit 1 }
  ' "$1"
}

# expect_headers <path>: compares the headers of the last fetch with the
# target set of ENVIRONMENT.
expect_headers() {
  local path=$1 name want got
  while IFS=$'\t' read -r name want; do
    if [[ $want == $'\x01' ]]; then
      if got=$(header_value "$HEADERS" "$name"); then
        fail "${path}: ${name} must be absent, got \"${got}\"."
      fi
    elif ! got=$(header_value "$HEADERS" "$name"); then
      fail "${path}: ${name} is missing, expected \"${want}\"."
    elif [[ $got != "$want" ]]; then
      fail "${path}: ${name} is \"${got}\", expected \"${want}\"."
    fi
  done < <(jq -r --arg env "$ENVIRONMENT" '
    .headers.all + .headers[$env] | to_entries[]
    | "\(.key)\t\(.value // "\u0001")"' "$HEADERS_FILE")
}

check_headers() {
  local path asset host status location
  if ! jq -e --arg env "$ENVIRONMENT" '.headers.all and .headers[$env] and .paths' \
    "$HEADERS_FILE" >/dev/null 2>&1; then
    fail "${HEADERS_FILE} is unreadable or has no header set for \"${ENVIRONMENT}\"."
    return
  fi
  while read -r path; do
    fetch "$path"
    if [[ $CHALLENGED == true ]]; then
      challenged "$path"
      return
    elif [[ $STATUS != 200 ]]; then
      fail "${path} answered HTTP ${STATUS} after 3 attempts."
      continue
    fi
    # Build assets go through their own nginx location, so one is checked
    # too: the first one the home page references.
    [[ $path == / ]] && asset=$(grep -oE '/_next/static/[^"]+[.](css|js)' "$BODY" | head -1 || true)
    expect_headers "$path"
  done < <(jq -r '.paths[]' "$HEADERS_FILE")
  if [[ -n ${asset:-} ]]; then
    fetch "$asset"
    if [[ $STATUS == 200 ]]; then expect_headers "$asset"; else fail "${asset} answered HTTP ${STATUS}."; fi
  else
    fail "/ references no /_next/static asset to check."
  fi

  host=${BASE_URL#https://}
  host=${host%%/*}
  read -r status location < <(curl -sS --max-time 20 -A "$USER_AGENT" -o /dev/null \
    -w '%{http_code} %{redirect_url}\n' "http://${host}/" || echo 000)
  log "GET http://${host}/: HTTP ${status} -> ${location:-}"
  local want_status
  want_status=$(jq -r '.httpRedirectStatus' "$HEADERS_FILE")
  if [[ $status != "$want_status" || $location != "https://${host}/" ]]; then
    fail "http://${host}/ answered HTTP ${status} to \"${location:-}\", expected ${want_status} to https://${host}/."
  fi
}

check_aktualitaet() {
  local due="$WORK/due" status=0 line
  : >"$due"
  AKTUALITAET_REPORT=$due pnpm --silent test:aktualitaet >&2 || status=$?
  while IFS= read -r line; do
    [[ -n $line ]] && fail "$line"
  done <"$due"
  # A failure without a due fact is a broken check, not a finding: no issue,
  # but a red run.
  if ((status != 0)) && [[ $OUTCOME != fail ]]; then
    annotate error "pnpm test:aktualitaet failed (exit ${status}) without listing a due fact."
    exit "$status"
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
  headers)
    check_headers
    report headers "Security headers off on ${BASE_URL}" \
      "The response headers of ${BASE_URL} differ from deploy/security-headers.json (${ENVIRONMENT}):"
    ;;
  aktualitaet)
    check_aktualitaet
    report aktualitaet "Freshness checks due" \
      "These time-bound facts were last checked more than 90 days ago (docs/QUALITAET.md, K5). Check each one against reality, have Yannik fix the text where it is wrong, then set its checked day to the day of the check:"
    ;;
  *)
    log "usage: uptime.sh site|strava|headers|aktualitaet"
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
