#!/usr/bin/env bash
# End-to-end test of deploy/deploy-from-mac.sh against the local Docker daemon
# instead of the VPS (DEPLOY_SSH="sh -c"). Run with `pnpm test:deploy`.
#
# Snapshots the working tree (tracked plus untracked, not ignored) into a
# throwaway Git repo, so uncommitted changes are tested too, then:
#   1. checks the hints for a dirty tree, a missing stack directory and a
#      missing or too open .env;
#   2. deploys for real on 127.0.0.1:3314 and checks health, /,
#      /projekte/fuelivo and /zeitmaschine;
#   3. checks that deploy-remote.sh refuses a missing local image without
#      touching the container, and rolls back from an image that never
#      becomes healthy (takes about 90 s).
# Everything it creates (containers, volume, images homepage-e2e:*, temp
# directory) is removed at the end, also on failure.
set -euo pipefail

PORT=3314
PROJECT=homepage-e2e
root=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
work=$(mktemp -d "${TMPDIR:-/tmp}/homepage-deploy-e2e.XXXXXX")
repo=$work/repo
stack=$work/stack

export COMPOSE_PROJECT_NAME=$PROJECT
export DEPLOY_SSH="sh -c" DEPLOY_HOST=localhost DEPLOY_DIR=$stack
export IMAGE_REPO=$PROJECT HOST_PORT=$PORT
export NEXT_PUBLIC_UMAMI_SRC="" NEXT_PUBLIC_UMAMI_WEBSITE_ID=""

# shellcheck disable=SC2086 # ids are word-split on purpose
cleanup() {
  local ids
  ids=$(docker ps -aq --filter "label=com.docker.compose.project=${PROJECT}")
  [[ -z $ids ]] || docker rm -f $ids >/dev/null
  docker volume rm "${PROJECT}_data" >/dev/null 2>&1 || true
  ids=$(docker image ls "$PROJECT" -q | sort -u)
  [[ -z $ids ]] || docker image rm -f $ids >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

fail() {
  echo "FAIL: $*" >&2
  exit 1
}
pass() { echo "ok - $*"; }

# Runs the deploy script and expects it to fail with a message containing $1.
expect_hint() {
  local want=$1 out
  shift
  if out=$("$repo/deploy/deploy-from-mac.sh" --skip-check "$@" 2>&1); then
    fail "expected a failure with '${want}', got success"
  fi
  grep -qF -- "$want" <<<"$out" || fail "expected '${want}' in: ${out}"
  grep -q 'the running container was not touched' <<<"$out" ||
    fail "abort message missing in: ${out}"
}

web() { docker ps -q --filter "label=com.docker.compose.project=${PROJECT}" --filter label=com.docker.compose.service=web; }

if curl -fsS --max-time 2 -o /dev/null "http://127.0.0.1:${PORT}/" 2>/dev/null; then
  fail "port ${PORT} is already in use"
fi
[[ -z $(docker ps -aq --filter "label=com.docker.compose.project=${PROJECT}") ]] ||
  fail "a ${PROJECT} stack already exists; remove it first"

# Snapshot of the working tree as a fresh, clean repo.
mkdir "$repo"
(cd "$root" && git ls-files -z --cached --others --exclude-standard |
  while IFS= read -r -d '' f; do [[ -e $f || -L $f ]] && printf '%s\0' "$f"; done |
  tar --null -T - -cf -) | tar -xf - -C "$repo"
git -C "$repo" init -q
git -C "$repo" add -A
git -C "$repo" -c user.name=e2e -c user.email=e2e@localhost commit -qm "test: snapshot for the deploy e2e test"
short=$(git -C "$repo" rev-parse HEAD | cut -c1-7)
tag=sha-$short

# 1. Preconditions and their hints.
touch "$repo/stray-file"
expect_hint "uncommitted changes"
rm "$repo/stray-file"
pass "dirty working tree is refused"

expect_hint "sudo install -d -o yannik -g yannik -m 750 ${stack}"
pass "missing stack directory prints the install command"

mkdir -m 750 "$stack"
expect_hint "umask 077 && touch ${stack}/.env"
pass "missing .env prints the touch command"

touch "$stack/.env"
chmod 644 "$stack/.env"
expect_hint "chmod 600 ${stack}/.env"
chmod 600 "$stack/.env"
pass ".env with a wider mode is refused"

[[ -z $(docker image ls "${PROJECT}" -q) ]] || fail "a hint run built an image"

# 2. The real deploy.
out=$("$repo/deploy/deploy-from-mac.sh" --skip-check 2>&1) || fail "deploy failed: ${out}"
echo "$out" | tail -n 3
grep -qx "Result: ${PROJECT}:${tag} on 127.0.0.1:${PORT}, health: ok" <<<"$out" ||
  fail "result line missing"
pass "deploy reports health ok"

[[ $(<"$stack/.deployed-tag") == "${PROJECT}:${tag}" ]] || fail ".deployed-tag is $(<"$stack/.deployed-tag")"
[[ -d $stack/src-$short && ! -e $stack/src-$short/node_modules && ! -e $stack/src-$short/.env ]] ||
  fail "src-${short} missing or carries untracked files"
[[ $(docker inspect -f '{{.State.Health.Status}}' "$(web)") == healthy ]] || fail "container not healthy"
[[ $(docker inspect -f '{{.Config.Image}}' "$(web)") == "${PROJECT}:${tag}" ]] || fail "wrong image running"
pass "state file, sources and container match ${tag}"

for path in / /projekte/fuelivo /zeitmaschine; do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://127.0.0.1:${PORT}${path}")
  [[ $code == 200 ]] || fail "GET ${path} returned ${code}"
  pass "GET ${path} 200"
done

# 3. Refusal and rollback in deploy-remote.sh with local images.
running=$(web)
if IMAGE_TAG=sha-missing bash "$stack/deploy-remote.sh" >/dev/null 2>&1; then
  fail "deploy of a missing image succeeded"
fi
[[ $(web) == "$running" ]] || fail "missing image touched the running container"
pass "missing local image is refused before the container is touched"

docker build -q -t "${PROJECT}:sha-broken" - >/dev/null <<EOF
FROM ${PROJECT}:${tag}
CMD ["node", "-e", "setInterval(() => {}, 1e6)"]
EOF
set +e
IMAGE_TAG=sha-broken bash "$stack/deploy-remote.sh" >/dev/null 2>&1
rc=$?
set -e
[[ $rc == 1 ]] || fail "broken image: expected exit 1, got ${rc}"
[[ $(<"$stack/.deployed-tag") == "${PROJECT}:${tag}" ]] || fail ".deployed-tag changed after rollback"
[[ $(docker inspect -f '{{.Config.Image}}' "$(web)") == "${PROJECT}:${tag}" ]] || fail "rollback runs the wrong image"
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://127.0.0.1:${PORT}/")
[[ $code == 200 ]] || fail "GET / after rollback returned ${code}"
pass "unhealthy image rolls back to ${tag}"

echo "All deploy e2e checks passed."
