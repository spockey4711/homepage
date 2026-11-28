#!/usr/bin/env bash
# Deploys the homepage on the VPS from a GHCR image (docs/DEPLOY.md), after the
# garage's deploy-remote.sh, plus an automatic rollback.
#
# Run over SSH by .github/workflows/ci.yml in /opt/containers/homepage, after
# the workflow has copied compose.yaml and this script there. Also fine to run
# by hand in that directory. Expects:
#   IMAGE_TAG  the immutable image tag to run (sha-<7>)
#   HOST_PORT  the loopback port Nginx proxies to (3002 for the apex)
#
# The tag of the last healthy deploy is kept in .deployed-tag. If the new tag
# does not come up healthy, the script redeploys that tag and exits non-zero,
# so the workflow run fails while the site keeps serving the previous version.
set -euo pipefail
: "${IMAGE_TAG:?IMAGE_TAG is required}"
: "${HOST_PORT:?HOST_PORT is required}"
export HOST_PORT

cd "$(dirname "$0")"
IMAGE=ghcr.io/spockey4711/homepage
STATE_FILE=.deployed-tag
previous=""
if [[ -f $STATE_FILE ]]; then
  previous=$(<"$STATE_FILE")
fi

# Pull first: a missing tag fails here, before the running container is touched.
start() {
  echo "Starting ${IMAGE}:$1 on 127.0.0.1:${HOST_PORT}"
  IMAGE_TAG=$1 docker compose pull --quiet
  IMAGE_TAG=$1 docker compose up -d --remove-orphans
}

# Healthy means both: Docker's healthcheck passes inside the container and the
# app answers on the loopback port Nginx uses. 90 s covers a cold start with
# room to spare, also on an engine that ignores the healthcheck start interval.
wait_healthy() {
  local container status
  for _ in $(seq 1 45); do
    container=$(IMAGE_TAG=$1 docker compose ps -q web)
    status=$(docker inspect -f '{{.State.Health.Status}}' "$container" 2>/dev/null || echo missing)
    if [[ $status == healthy ]] &&
      curl -fsS --max-time 5 -o /dev/null "http://127.0.0.1:${HOST_PORT}/"; then
      echo "${IMAGE}:$1 is healthy on 127.0.0.1:${HOST_PORT}."
      return 0
    fi
    sleep 2
  done
  echo "${IMAGE}:$1 did not become healthy within 90 s (last status: ${status})." >&2
  IMAGE_TAG=$1 docker compose logs --tail=50 web >&2 || true
  return 1
}

start "$IMAGE_TAG"
if wait_healthy "$IMAGE_TAG"; then
  printf '%s\n' "$IMAGE_TAG" >"$STATE_FILE"
  # Dangling layers only; earlier tags stay pullable for a rollback.
  docker image prune -f >/dev/null
  exit 0
fi

if [[ -z $previous || $previous == "$IMAGE_TAG" ]]; then
  echo "No earlier healthy tag to roll back to." >&2
  exit 1
fi

echo "Rolling back to ${IMAGE}:${previous}." >&2
start "$previous"
if wait_healthy "$previous"; then
  echo "Rolled back to ${previous}; ${IMAGE_TAG} is NOT deployed." >&2
  exit 1
fi
echo "Rollback to ${previous} failed as well. The site is down." >&2
exit 2
