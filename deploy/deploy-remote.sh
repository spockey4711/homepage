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
#   IMAGE_REPO  optional, default ghcr.io/spockey4711/homepage. A repository
#               with a registry path (contains "/") is pulled; a plain local
#               name such as "homepage" must already exist and is not pulled.
#
# The image of the last healthy deploy is kept in .deployed-tag as
# <repo>:<tag> (a bare tag from older deploys means GHCR). If the new image
# does not come up healthy, the script redeploys that one and exits non-zero,
# so the caller fails while the site keeps serving the previous version.
set -euo pipefail
: "${IMAGE_TAG:?IMAGE_TAG is required}"
: "${HOST_PORT:?HOST_PORT is required}"
export HOST_PORT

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
  IMAGE_REPO=${ref%:*} IMAGE_TAG=${ref##*:} docker compose "$@"
}

# Fetch or verify the image first: a missing image fails here, before the
# running container is touched.
start() {
  local ref=$1 repo=${1%:*}
  if [[ $repo == */* ]]; then
    compose_for "$ref" pull --quiet
  elif ! docker image inspect "$ref" >/dev/null 2>&1; then
    echo "Local image ${ref} does not exist; build it first." >&2
    return 1
  fi
  echo "Starting ${ref} on 127.0.0.1:${HOST_PORT}"
  compose_for "$ref" up -d --remove-orphans
}

# Healthy means both: Docker's healthcheck passes inside the container and the
# app answers on the loopback port Nginx uses. 90 s covers a cold start with
# room to spare, also on an engine that ignores the healthcheck start interval.
wait_healthy() {
  local container status
  for _ in $(seq 1 45); do
    container=$(compose_for "$1" ps -q web)
    status=$(docker inspect -f '{{.State.Health.Status}}' "$container" 2>/dev/null || echo missing)
    if [[ $status == healthy ]] &&
      curl -fsS --max-time 5 -o /dev/null "http://127.0.0.1:${HOST_PORT}/"; then
      echo "$1 is healthy on 127.0.0.1:${HOST_PORT}."
      return 0
    fi
    sleep 2
  done
  echo "$1 did not become healthy within 90 s (last status: ${status})." >&2
  compose_for "$1" logs --tail=50 web >&2 || true
  return 1
}

start "$TARGET"
if wait_healthy "$TARGET"; then
  printf '%s\n' "$TARGET" >"$STATE_FILE"
  # Dangling layers of this app only; earlier tags stay for a rollback.
  docker image prune -f --filter "label=${SOURCE_LABEL}" >/dev/null
  exit 0
fi

if [[ -z $previous || $previous == "$TARGET" ]]; then
  echo "No earlier healthy image to roll back to." >&2
  exit 1
fi

echo "Rolling back to ${previous}." >&2
start "$previous"
if wait_healthy "$previous"; then
  echo "Rolled back to ${previous}; ${TARGET} is NOT deployed." >&2
  exit 1
fi
echo "Rollback to ${previous} failed as well. The site is down." >&2
exit 2
