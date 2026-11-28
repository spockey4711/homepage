#!/usr/bin/env bash
# The training numbers come from the runtime, never from the build
# (docs/adr/0006). Run with `pnpm test:training`.
#
# Builds the real image the way the deploy does, with no Strava variables and
# no /data volume, then starts it on 127.0.0.1:3315:
#   1. with dummy Strava keys and an example cache in a temporary DATA_DIR
#      (tests/deploy/write-training-cache.mjs): the very first request shows the
#      cache's numbers and no demo data, and nothing a summary must not carry;
#   2. without any Strava keys: the demo data, marked as such.
# Container, image and temp directory are removed at the end, also on failure.
set -euo pipefail

PORT=3315
IMAGE=homepage-training-e2e:test
NAME=homepage-training-e2e
here=$(cd "$(dirname "$0")" && pwd)
root=$(git -C "$here" rev-parse --show-toplevel)
work=$(mktemp -d "${TMPDIR:-/tmp}/homepage-training-e2e.XXXXXX")

cleanup() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker image rm -f "$IMAGE" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

fail() {
  echo "FAIL: $*" >&2
  exit 1
}
pass() { echo "ok - $*"; }

if curl -fsS --max-time 2 -o /dev/null "http://127.0.0.1:${PORT}/" 2>/dev/null; then
  fail "port ${PORT} is already in use"
fi

# Builds like the deploy: no Strava variables, no volume, empty Umami args.
env -u STRAVA_CLIENT_ID -u STRAVA_CLIENT_SECRET -u DATA_DIR \
  docker build -q -t "$IMAGE" "$root" >/dev/null || fail "image build failed"
pass "image built without Strava env"

# Starts the image with the given docker run flags and waits for health.
start() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NAME" -p "127.0.0.1:${PORT}:3000" "$@" "$IMAGE" >/dev/null
  for _ in $(seq 1 60); do
    [[ $(docker inspect -f '{{.State.Health.Status}}' "$NAME") == healthy ]] && return
    sleep 1
  done
  docker logs "$NAME" >&2
  fail "container never became healthy"
}

# The home page as the first visitor gets it. The healthcheck has fetched it
# already, but it renders the same per request; a fresh page proves the same.
home() { curl -fsS --max-time 10 "http://127.0.0.1:${PORT}/"; }

expect_in() {
  grep -qF -- "$2" <<<"$1" || fail "expected '$2' on the home page ($3)"
}
expect_not_in() {
  ! grep -qF -- "$2" <<<"$1" || fail "unexpected '$2' on the home page ($3)"
}

# 1. Runtime config plus cache: the cache's numbers right away.
data=$work/data
node "$here/write-training-cache.mjs" "$data"
chmod 755 "$data"
chmod 644 "$data/activities.json"
printf '%s\n' STRAVA_CLIENT_ID=4711 STRAVA_CLIENT_SECRET=dummy \
  STRAVA_VERIFY_TOKEN=dummy STRAVA_SYNC_SECRET=dummy >"$work/env"
start --env-file "$work/env" -e DATA_DIR=/training -v "$data:/training:ro"
page=$(home)
ctx="with Strava env and cache"
expect_in "$page" "Powered by Strava" "$ctx"
expect_in "$page" "Quelle: Strava" "$ctx"
expect_in "$page" "Last <b>25</b>" "$ctx"
expect_in "$page" "Laufen, 9,0 km in 54:00, " "$ctx"
expect_not_in "$page" "Beispieldaten" "$ctx"
expect_not_in "$page" "Last <b>54</b>" "$ctx"
pass "first request shows the cache's numbers, no demo data"
# Only the summary leaves the server: no names, no heart rate, no effort.
for secret in "Example run" "Private session" "averageHeartRate" "relativeEffort"; do
  expect_not_in "$page" "$secret" "$ctx"
done
pass "nothing beyond the summary is on the page"

# 2. No Strava config at runtime: the demo data, labelled.
start
page=$(home)
ctx="without Strava env"
expect_in "$page" "Beispieldaten, später Strava" "$ctx"
expect_not_in "$page" "Powered by Strava" "$ctx"
pass "without Strava keys the page shows the labelled demo data"

echo "All training runtime checks passed."
