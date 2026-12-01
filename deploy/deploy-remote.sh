#!/usr/bin/env bash
# Deploys the homepage on the VPS (docs/DEPLOY.md), after the garage's
# deploy-remote.sh, plus an automatic rollback.
#
# Run in /opt/containers/homepage, next to compose.yaml, by two callers:
#   - .github/workflows/ci.yml over SSH, with a GHCR image it pushed before;
#   - deploy/deploy-from-mac.sh, with an image it just built on the server
#     ("Deploy ohne Actions"). Also fine to run by hand in that directory.
# Expects:
#   IMAGE_TAG   the immutable image tag to run (sha-<7>)
#   HOST_PORT   the loopback port Nginx proxies to (3002 for the apex)
#   STANDBY_PORT  optional, the loopback port of Nginx's backup upstream
#               (3022 for the apex, docs/DEPLOY.md section 15). When set, the
#               new image first starts there as "standby" and has to be
#               healthy before web is touched; Nginx sends the requests that
#               hit web while it restarts to the standby, so visitors never
#               see the gap. Unset, web is recreated in place, with a few
#               seconds of 502s. A STANDBY_PORT that anything but this
#               stack's standby listens on stops the deploy up front.
#   IMAGE_REPO  optional, default ghcr.io/spockey4711/homepage. A repository
#               with a registry path (contains "/") is pulled; a plain local
#               name such as "homepage" must already exist and is not pulled.
#
# The image of the last healthy deploy is kept in .deployed-tag as
# <repo>:<tag> (a bare tag from older deploys means GHCR). If the new image
# does not come up healthy, the script redeploys that one and exits non-zero,
# so the caller fails while the site keeps serving the previous version. With
# a standby, an image that never becomes healthy does not reach web at all.
set -euo pipefail
: "${IMAGE_TAG:?IMAGE_TAG is required}"
: "${HOST_PORT:?HOST_PORT is required}"
export HOST_PORT
STANDBY_PORT=${STANDBY_PORT:-}
if [[ -n $STANDBY_PORT ]]; then
  [[ $STANDBY_PORT =~ ^[0-9]+$ && $STANDBY_PORT != "$HOST_PORT" ]] || {
    echo "STANDBY_PORT must be a port other than HOST_PORT, got '${STANDBY_PORT}'." >&2
    exit 1
  }
  export STANDBY_PORT
fi

cd "$(dirname "$0")"
GHCR_REPO=ghcr.io/spockey4711/homepage
SOURCE_LABEL=org.opencontainers.image.source=https://github.com/spockey4711/homepage
STATE_FILE=.deployed-tag
TARGET="${IMAGE_REPO:-$GHCR_REPO}:${IMAGE_TAG}"
previous=""
if [[ -f $STATE_FILE ]]; then
  previous=$(<"$STATE_FILE")
  [[ $previous == *:* ]] || previous="${GHCR_REPO}:${previous}"
fi

# Runs docker compose for one image reference <repo>:<tag>.
compose_for() {
  local ref=$1
  shift
  IMAGE_REPO=${ref%:*} IMAGE_TAG=${ref##*:} docker compose --profile standby "$@"
}

# Fetches or verifies the image: a missing image fails here, before any
# container is touched.
fetch() {
  local ref=$1 repo=${1%:*}
  if [[ $repo == */* ]]; then
    compose_for "$ref" pull --quiet web
  elif ! docker image inspect "$ref" >/dev/null 2>&1; then
    echo "Local image ${ref} does not exist; build it first." >&2
    return 1
  fi
}

# start <ref> <service> <port>
start() {
  echo "Starting ${1} as ${2} on 127.0.0.1:${3}"
  compose_for "$1" up -d --no-deps --remove-orphans "$2"
}

# Healthy means both: Docker's healthcheck passes inside the container and the
# app answers on its loopback port. 90 s covers a cold start with room to
# spare, also on an engine that ignores the healthcheck start interval.
# wait_healthy <ref> <service> <port>
wait_healthy() {
  local container status
  for _ in $(seq 1 45); do
    container=$(compose_for "$1" ps -q "$2")
    status=$(docker inspect -f '{{.State.Health.Status}}' "$container" 2>/dev/null || echo missing)
    if [[ $status == healthy ]] &&
      curl -fsS --max-time 5 -o /dev/null "http://127.0.0.1:${3}/"; then
      echo "$1 is healthy as ${2} on 127.0.0.1:${3}."
      return 0
    fi
    sleep 2
  done
  echo "$1 did not become healthy as ${2} within 90 s (last status: ${status})." >&2
  compose_for "$1" logs --tail=50 "$2" >&2 || true
  return 1
}

# Removes the standby, also when the script fails halfway. The stop is
# graceful (compose.yaml): requests still on the standby finish first.
stop_standby() {
  [[ -n $STANDBY_PORT ]] || return 0
  compose_for "$TARGET" rm --stop --force standby >/dev/null 2>&1 || true
}
trap stop_standby EXIT

# Nginx's backup upstream points at STANDBY_PORT at all times, so the port has
# to belong to this stack alone: anything else listening there would get the
# site's visitors whenever web does not answer. A standby left over from an
# aborted deploy is this stack's own and goes first; whatever still listens
# afterwards stops the deploy before any container is touched.
standby_port_free() {
  local owners
  stop_standby
  owners=$(docker ps --filter "publish=${STANDBY_PORT}" --format \
    '{{.Names}} (compose project: {{or (.Label "com.docker.compose.project") "none"}})')
  if [[ -n $owners ]]; then
    echo "STANDBY_PORT ${STANDBY_PORT} is published by another container:" >&2
    echo "$owners" >&2
  elif (: <"/dev/tcp/127.0.0.1/${STANDBY_PORT}") 2>/dev/null; then
    echo "Something outside Docker listens on 127.0.0.1:${STANDBY_PORT} (STANDBY_PORT)." >&2
  else
    return 0
  fi
  echo "Pick a free STANDBY_PORT and point Nginx's backup upstream at it (docs/DEPLOY.md, section 15)." >&2
  return 1
}

fetch "$TARGET"
if [[ -n $STANDBY_PORT ]]; then
  if ! standby_port_free; then
    echo "${TARGET} is NOT deployed; web was not touched." >&2
    exit 1
  fi
  start "$TARGET" standby "$STANDBY_PORT"
  if ! wait_healthy "$TARGET" standby "$STANDBY_PORT"; then
    echo "${TARGET} is NOT deployed; web was not touched." >&2
    exit 1
  fi
fi

start "$TARGET" web "$HOST_PORT"
if wait_healthy "$TARGET" web "$HOST_PORT"; then
  printf '%s\n' "$TARGET" >"$STATE_FILE"
  stop_standby
  # Dangling layers of this app only; earlier tags stay for a rollback.
  docker image prune -f --filter "label=${SOURCE_LABEL}" >/dev/null
  exit 0
fi

if [[ -z $previous || $previous == "$TARGET" ]]; then
  echo "No earlier healthy image to roll back to." >&2
  exit 1
fi

echo "Rolling back to ${previous}." >&2
if fetch "$previous" && start "$previous" web "$HOST_PORT" &&
  wait_healthy "$previous" web "$HOST_PORT"; then
  echo "Rolled back to ${previous}; ${TARGET} is NOT deployed." >&2
  exit 1
fi
echo "Rollback to ${previous} failed as well. The site is down." >&2
exit 2
