#!/usr/bin/env bash
# End-to-end test of deploy/deploy-from-mac.sh against the local Docker daemon
# instead of the VPS (DEPLOY_SSH="sh -c"). Run with `pnpm test:deploy`.
#
# Snapshots the working tree (tracked plus untracked, not ignored) into a
# throwaway Git repo, so uncommitted changes are tested too, then:
#   1. checks the hints for a dirty tree, a missing stack directory and a
#      missing or too open .env;
#   2. deploys for real on 127.0.0.1:3314 (standby on 3324) and checks
#      health, /, /projekte/fuelivo and /zeitmaschine;
#   3. redeploys while probing the two ports the way Nginx's upstream does
#      (web first, standby as backup) and expects no request without an
#      answer: a deploy shows no 502 (docs/DEPLOY.md, section 15); a standby
#      left over from an aborted deploy is replaced, not refused;
#   4. checks that deploy-remote.sh refuses a missing local image and a
#      standby port that another container or process listens on without
#      touching the container, keeps web untouched when the new image never
#      becomes healthy on the standby, and without a standby rolls back from
#      such an image (each about 90 s);
#   5. holds a streamed response open (its Suspense hole reads the training
#      cache from a FIFO), stops the container like a deploy does and expects
#      the response to finish after Docker's default 10 s, while new
#      connections are refused: the graceful stop from compose.yaml.
# Everything it creates (containers, volume, images homepage-e2e:*, temp
# directory) is removed at the end, also on failure.
set -euo pipefail

PORT=3314
STANDBY=3324
SLOW=3334
PROJECT=homepage-e2e
FOREIGN=homepage-e2e-foreign
root=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
work=$(mktemp -d "${TMPDIR:-/tmp}/homepage-deploy-e2e.XXXXXX")
repo=$work/repo
stack=$work/stack

export COMPOSE_PROJECT_NAME=$PROJECT
export DEPLOY_SSH="sh -c" DEPLOY_HOST=localhost DEPLOY_DIR=$stack
export IMAGE_REPO=$PROJECT HOST_PORT=$PORT STANDBY_PORT=$STANDBY
export NEXT_PUBLIC_UMAMI_SRC="" NEXT_PUBLIC_UMAMI_WEBSITE_ID=""

# shellcheck disable=SC2086 # ids are word-split on purpose
cleanup() {
  local ids
  [[ -z ${listener:-} ]] || kill "$listener" 2>/dev/null || true
  docker rm -f "$FOREIGN" >/dev/null 2>&1 || true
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

service() { docker ps -q --filter "label=com.docker.compose.project=${PROJECT}" --filter "label=com.docker.compose.service=$1"; }
web() { service web; }

for p in "$PORT" "$STANDBY" "$SLOW"; do
  if curl -fsS --max-time 2 -o /dev/null "http://127.0.0.1:${p}/" 2>/dev/null; then
    fail "port ${p} is already in use"
  fi
done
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
[[ -z $(service standby) ]] || fail "standby still runs after the deploy"
pass "state file, sources and container match ${tag}, standby removed"

for path in / /projekte/fuelivo /zeitmaschine; do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://127.0.0.1:${PORT}${path}")
  [[ $code == 200 ]] || fail "GET ${path} returned ${code}"
  pass "GET ${path} 200"
done

# 3. Redeploy without a gap. The probe asks web first and the standby only
# when web does not answer, like the upstream in deploy/nginx.
docker tag "${PROJECT}:${tag}" "${PROJECT}:sha-next"
# A standby an aborted deploy left behind is this stack's own: the redeploy
# has to replace it, not refuse the port.
(cd "$stack" && IMAGE_TAG=$tag docker compose --profile standby up -d --no-deps standby >/dev/null 2>&1) ||
  fail "could not start a leftover standby"
[[ -n $(service standby) ]] || fail "leftover standby does not run"
probe() {
  local misses=0 total=0
  while [[ ! -e $work/deployed ]]; do
    total=$((total + 1))
    curl -fsS --max-time 5 -o /dev/null "http://127.0.0.1:${PORT}/" 2>/dev/null ||
      curl -fsS --max-time 5 -o /dev/null "http://127.0.0.1:${STANDBY}/" 2>/dev/null ||
      misses=$((misses + 1))
    sleep 0.05
  done
  echo "$misses $total" >"$work/probe"
}
probe &
IMAGE_TAG=sha-next bash "$stack/deploy-remote.sh" >/dev/null 2>&1 || fail "redeploy failed"
touch "$work/deployed"
wait
read -r misses total <"$work/probe"
((total > 20)) || fail "probe ran only ${total} requests"
((misses == 0)) || fail "${misses} of ${total} requests got no answer during the redeploy"
[[ $(docker inspect -f '{{.Config.Image}}' "$(web)") == "${PROJECT}:sha-next" ]] || fail "redeploy runs the wrong image"
[[ -z $(service standby) ]] || fail "standby still runs after the redeploy"
pass "redeploy replaced a leftover standby and answered all ${total} requests"
IMAGE_TAG=$tag bash "$stack/deploy-remote.sh" >/dev/null 2>&1 || fail "deploy back to ${tag} failed"

# 4. Refusal, standby gate and rollback in deploy-remote.sh with local images.
running=$(web)
if IMAGE_TAG=sha-missing bash "$stack/deploy-remote.sh" >/dev/null 2>&1; then
  fail "deploy of a missing image succeeded"
fi
[[ $(web) == "$running" ]] || fail "missing image touched the running container"
pass "missing local image is refused before the container is touched"

# Runs deploy-remote.sh with $1 as image tag and expects exit 1 with $2 in
# its output and web untouched.
expect_refusal() {
  local out rc
  set +e
  out=$(IMAGE_TAG=$1 bash "$stack/deploy-remote.sh" 2>&1)
  rc=$?
  set -e
  [[ $rc == 1 ]] || fail "expected exit 1, got ${rc}: ${out}"
  grep -qF -- "$2" <<<"$out" || fail "expected '$2' in: ${out}"
  [[ $(web) == "$running" ]] || fail "refused deploy touched web"
  [[ -z $(service standby) ]] || fail "refused deploy started a standby"
}

# The standby port taken by another compose project, as 3012 by zimmer-3d.
docker run -d --name "$FOREIGN" --label com.docker.compose.project=zimmer-3d \
  -p "127.0.0.1:${STANDBY}:3000" "${PROJECT}:${tag}" >/dev/null
expect_refusal sha-next "${FOREIGN} (compose project: zimmer-3d)"
[[ $(docker inspect -f '{{.State.Running}}' "$FOREIGN") == true ]] || fail "deploy stopped the foreign container"
docker rm -f "$FOREIGN" >/dev/null
pass "standby port published by another compose project is refused"

# The standby port taken by a process outside Docker.
node -e "require('node:net').createServer().listen(${STANDBY}, '127.0.0.1')" &
listener=$!
for _ in $(seq 1 50); do (: <"/dev/tcp/127.0.0.1/${STANDBY}") 2>/dev/null && break; sleep 0.1; done
expect_refusal sha-next "Something outside Docker listens on 127.0.0.1:${STANDBY}"
kill "$listener"
wait "$listener" 2>/dev/null || true
listener=""
pass "standby port taken by a process outside Docker is refused"

docker build -q -t "${PROJECT}:sha-broken" - >/dev/null <<EOF
FROM ${PROJECT}:${tag}
CMD ["node", "-e", "setInterval(() => {}, 1e6)"]
EOF
set +e
IMAGE_TAG=sha-broken bash "$stack/deploy-remote.sh" >/dev/null 2>&1
rc=$?
set -e
[[ $rc == 1 ]] || fail "broken image on the standby: expected exit 1, got ${rc}"
[[ $(web) == "$running" ]] || fail "broken image on the standby touched web"
[[ -z $(service standby) ]] || fail "broken standby was not removed"
pass "unhealthy image fails on the standby, web untouched"

set +e
STANDBY_PORT="" IMAGE_TAG=sha-broken bash "$stack/deploy-remote.sh" >/dev/null 2>&1
rc=$?
set -e
[[ $rc == 1 ]] || fail "broken image: expected exit 1, got ${rc}"
[[ $(<"$stack/.deployed-tag") == "${PROJECT}:${tag}" ]] || fail ".deployed-tag changed after rollback"
[[ $(docker inspect -f '{{.Config.Image}}' "$(web)") == "${PROJECT}:${tag}" ]] || fail "rollback runs the wrong image"
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://127.0.0.1:${PORT}/")
[[ $code == 200 ]] || fail "GET / after rollback returned ${code}"
pass "unhealthy image rolls back to ${tag}"

# 5. Graceful stop. The deployed containers carry the settings from
# compose.yaml; a one-off container of the same service shows what they do.
[[ $(docker inspect -f '{{.HostConfig.Init}} {{.Config.StopTimeout}}' "$(web)") == "true 30" ]] ||
  fail "web runs without init or the 30 s stop grace period"
slow=${PROJECT}-slow
(cd "$stack" && IMAGE_TAG=$tag docker compose run -d --no-deps --name "$slow" \
  -p "127.0.0.1:${SLOW}:3000" -e STRAVA_CLIENT_ID=4711 -e STRAVA_CLIENT_SECRET=dummy \
  -e DATA_DIR=/tmp/slow web >/dev/null 2>&1) || fail "could not start ${slow}"
for _ in $(seq 1 45); do
  [[ $(docker inspect -f '{{.State.Health.Status}}' "$slow") == healthy ]] && break
  sleep 2
done
[[ $(docker inspect -f '{{.State.Health.Status}}' "$slow") == healthy ]] || fail "${slow} did not become healthy"
# The healthcheck has just passed and waits 30 s for the next run, so the
# page request below is the only reader of the FIFO.
docker exec "$slow" sh -c 'mkdir -p /tmp/slow && mkfifo /tmp/slow/activities.json'
node "$(dirname "$0")/write-training-cache.mjs" "$work/cache"
curl -sS -N -o "$work/slow.html" "http://127.0.0.1:${SLOW}/" 2>"$work/slow.err" &
reader=$!
sleep 2
[[ -s $work/slow.html ]] || fail "the shell of / did not stream before the stop"
! grep -qF "9,0 km" "$work/slow.html" || fail "the training hole resolved before the stop"
started=$SECONDS
docker stop "$slow" >/dev/null &
stopper=$!
sleep 2
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://127.0.0.1:${SLOW}/api/health" || true)
[[ $code == 000 ]] || fail "a new request during the stop got HTTP ${code}"
# Past Docker's default grace period of 10 s.
sleep 10
docker exec -i "$slow" sh -c 'cat >/tmp/slow/activities.json' <"$work/cache/activities.json" ||
  fail "${slow} was gone before the response finished"
wait "$reader" || fail "the streamed response broke off: $(<"$work/slow.err")"
wait "$stopper"
grep -qF "Laufen, 9,0 km in 54:00, " "$work/slow.html" || fail "the training hole is missing from the response"
[[ $(tail -c 100 "$work/slow.html") == *"</html>" ]] || fail "the response ends without </html>"
[[ $(docker inspect -f '{{.State.ExitCode}}' "$slow") == 143 ]] ||
  fail "${slow} exited with $(docker inspect -f '{{.State.ExitCode}}' "$slow"), not 143 (SIGTERM)"
pass "stop finished a response streamed for $((SECONDS - started)) s and refused new requests"

echo "All deploy e2e checks passed."
