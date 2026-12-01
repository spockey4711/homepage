#!/usr/bin/env bash
# Deploys the homepage from the Mac without GitHub Actions (docs/DEPLOY.md,
# "Deploy ohne Actions"): packs the committed HEAD with git archive, streams it
# to the VPS over SSH, builds the image there natively and rolls it out with
# deploy/deploy-remote.sh (health check and automatic rollback included).
#
# Usage: deploy/deploy-from-mac.sh [--skip-check] [--dry-run]
#   --skip-check  do not run `pnpm check` first
#   --dry-run     print the commands instead of running them
#
# Environment (all optional):
#   HOST_PORT     loopback port of the stack: 3014 preview (default), 3002 apex
#   STANDBY_PORT  port of Nginx's backup upstream for a deploy without 502s
#                 (3022 for the apex, docs/DEPLOY.md section 15); unset, the
#                 container is replaced in place
#   DEPLOY_HOST   SSH host alias of the VPS (default contabo)
#   DEPLOY_SSH    command that runs one shell command string on the server
#                 (default "ssh $DEPLOY_HOST"); "sh -c" deploys to this machine
#   DEPLOY_DIR    stack directory on the server (default /opt/containers/homepage)
#   DEPLOY_USER   server user that owns DEPLOY_DIR, for hints (default yannik)
#   IMAGE_REPO    local image repository on the server (default homepage)
#   GH_REPO       repository holding the Umami variables (spockey4711/homepage)
#   NEXT_PUBLIC_UMAMI_SRC, NEXT_PUBLIC_UMAMI_WEBSITE_ID
#                 when set (also empty), used instead of `gh variable get`
#
# Nothing on the server changes before the image has been built; until
# deploy-remote.sh starts, the running container is never touched.
set -euo pipefail

HOST_PORT=${HOST_PORT:-3014}
DEPLOY_HOST=${DEPLOY_HOST:-contabo}
DEPLOY_SSH=${DEPLOY_SSH:-ssh $DEPLOY_HOST}
DEPLOY_DIR=${DEPLOY_DIR:-/opt/containers/homepage}
DEPLOY_USER=${DEPLOY_USER:-yannik}
IMAGE_REPO=${IMAGE_REPO:-homepage}
GH_REPO=${GH_REPO:-spockey4711/homepage}
SOURCE_URL=https://github.com/spockey4711/homepage
KEEP=3

run_check=1
dry_run=0
for arg in "$@"; do
  case $arg in
    --skip-check) run_check=0 ;;
    --dry-run) dry_run=1 ;;
    -h | --help)
      sed -n '2,/^set -euo/{/^set -euo/d;s/^# \{0,1\}//;p;}' "$0"
      exit 0
      ;;
    *)
      echo "Unknown argument: $arg (see --help)" >&2
      exit 64
      ;;
  esac
done

die() {
  echo "Error: $*" >&2
  exit 1
}

[[ $HOST_PORT =~ ^[0-9]+$ ]] || die "HOST_PORT must be a number, got '${HOST_PORT}'."
STANDBY_PORT=${STANDBY_PORT:-}
[[ -z $STANDBY_PORT || $STANDBY_PORT =~ ^[0-9]+$ ]] || die "STANDBY_PORT must be a number, got '${STANDBY_PORT}'."
[[ $IMAGE_REPO =~ ^[a-z0-9][a-z0-9._-]*$ ]] ||
  die "IMAGE_REPO must be a plain local name without registry, got '${IMAGE_REPO}'."
read -r -a ssh_cmd <<<"$DEPLOY_SSH"
((${#ssh_cmd[@]})) || die "DEPLOY_SSH is empty."

# Quotes one value for a POSIX shell on the server.
q() { printf "'%s'" "${1//\'/\'\\\'\'}"; }

# Runs a shell command string on the server; stdin is passed through.
remote() {
  if ((dry_run)); then
    printf '+ %s <<remote\n%s\n  remote\n' "$DEPLOY_SSH" "  ${1//$'\n'/$'\n'  }"
    return 0
  fi
  "${ssh_cmd[@]}" "$1"
}

phase=prepare
# shellcheck disable=SC2329 # invoked by the EXIT trap
on_exit() {
  local rc=$?
  if ((rc != 0)) && [[ $phase != rollout ]]; then
    echo "Aborted during ${phase}; the running container was not touched." >&2
  fi
}
trap on_exit EXIT

# 1. Preconditions on the Mac.
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
if [[ -n $(git status --porcelain) ]]; then
  if ((dry_run)); then
    echo "Warning: the working tree has uncommitted changes; a real run stops here." >&2
  else
    die "the working tree has uncommitted changes. Commit or stash them; only HEAD is deployed."
  fi
fi
sha=$(git rev-parse HEAD)
short=${sha:0:7}
tag=sha-${short}
image=${IMAGE_REPO}:${tag}
src=src-${short}
dir_q=$(q "$DEPLOY_DIR")
echo "Deploying ${short} ($(git log -1 --format=%s HEAD)) to ${DEPLOY_HOST}:${DEPLOY_DIR}, port ${HOST_PORT}."

if ((run_check)); then
  phase="pnpm check"
  if ((dry_run)); then echo "+ pnpm check"; else pnpm check; fi
fi

# Umami values are public repository variables, inlined into the image.
phase="reading the Umami variables"
umami() {
  local name=$1
  if [[ -n ${!name+x} ]]; then
    printf '%s' "${!name}"
  elif ((dry_run)); then
    printf '<gh variable get %s -R %s>' "$name" "$GH_REPO"
  else
    gh variable get "$name" -R "$GH_REPO" 2>/dev/null ||
      die "could not read ${name} via gh from ${GH_REPO}. Log in with 'gh auth login', or set ${name}= (empty disables analytics)."
  fi
}
umami_src=$(umami NEXT_PUBLIC_UMAMI_SRC)
umami_id=$(umami NEXT_PUBLIC_UMAMI_WEBSITE_ID)
if ((dry_run)); then
  echo "Umami: as configured"
elif [[ -n $umami_src && -n $umami_id ]]; then
  echo "Umami: on"
else
  echo "Umami: off"
fi

# 2. Preconditions on the server. Nothing is created here: anything that
# needs sudo or a decision is printed as a command for you to run.
phase="checking the server"
preflight=$(
  remote "d=${dir_q}
if ! docker info >/dev/null 2>&1; then echo no-docker
elif ! docker compose version >/dev/null 2>&1; then echo no-compose
elif [ ! -d \"\$d\" ]; then echo no-dir
elif [ ! -w \"\$d\" ]; then echo dir-not-writable
elif [ ! -f \"\$d/.env\" ]; then echo no-env
elif [ -z \"\$(find \"\$d/.env\" -prune -perm 0600)\" ]; then echo env-mode
else echo ok; fi"
) || die "could not run the check on ${DEPLOY_HOST} via '${DEPLOY_SSH}'. Is the SSH alias reachable?"
((dry_run)) && echo "$preflight" && preflight=ok
case $preflight in
  ok) ;;
  no-docker)
    die "'docker info' fails on ${DEPLOY_HOST} for this user. Add the user to the docker group once:
  ssh -t ${DEPLOY_HOST} 'sudo usermod -aG docker ${DEPLOY_USER}'
then open a new SSH session and run this script again." ;;
  no-compose) die "'docker compose' is not installed on ${DEPLOY_HOST}." ;;
  no-dir)
    die "${DEPLOY_DIR} does not exist on ${DEPLOY_HOST}. Create it once:
  ssh -t ${DEPLOY_HOST} 'sudo install -d -o ${DEPLOY_USER} -g ${DEPLOY_USER} -m 750 ${DEPLOY_DIR}'" ;;
  dir-not-writable)
    die "${DEPLOY_DIR} is not writable for the SSH user on ${DEPLOY_HOST}. Hand it over once:
  ssh -t ${DEPLOY_HOST} 'sudo chown ${DEPLOY_USER}:${DEPLOY_USER} ${DEPLOY_DIR} && sudo chmod 750 ${DEPLOY_DIR}'" ;;
  no-env)
    die "${DEPLOY_DIR}/.env is missing. Create it empty with mode 600 once:
  ssh ${DEPLOY_HOST} 'umask 077 && touch ${DEPLOY_DIR}/.env'" ;;
  env-mode)
    die "${DEPLOY_DIR}/.env must have mode 600. Fix it once:
  ssh ${DEPLOY_HOST} 'chmod 600 ${DEPLOY_DIR}/.env'" ;;
  *) die "unexpected answer from the server check: ${preflight}" ;;
esac

# 3. Stream the committed sources (tracked files only: no .env, no
# node_modules) into src-<sha7>, then keep the newest three.
phase="uploading the sources"
echo "Uploading ${src}"
unpack="set -eu
cd ${dir_q}
rm -rf ${src}.partial
mkdir ${src}.partial
tar -xzf - -C ${src}.partial
rm -rf ${src}
mv ${src}.partial ${src}
touch ${src}
ls -1dt src-*/ | tail -n +$((KEEP + 1)) | while read -r old; do rm -rf \"\$old\"; done"
if ((dry_run)); then
  echo "+ git archive --format=tar.gz HEAD | (piped into the next command)"
  remote "$unpack"
else
  git archive --format=tar.gz HEAD | remote "$unpack"
fi

# 4. Build natively on the server (amd64 there), with BuildKit if available.
# The full log stays in DEPLOY_DIR/build.log; on failure its tail is shown.
phase="building the image"
echo "Building ${image}"
remote "set -eu
cd ${dir_q}/${src}
progress=
if docker buildx version >/dev/null 2>&1; then export DOCKER_BUILDKIT=1; progress=--progress=plain; fi
if ! docker build \$progress \\
  --build-arg NEXT_PUBLIC_UMAMI_SRC=$(q "$umami_src") \\
  --build-arg NEXT_PUBLIC_UMAMI_WEBSITE_ID=$(q "$umami_id") \\
  --label org.opencontainers.image.source=${SOURCE_URL} \\
  --label org.opencontainers.image.revision=${sha} \\
  -t ${image} . >../build.log 2>&1; then
  tail -n 40 ../build.log >&2
  echo 'Build failed; full log in ${DEPLOY_DIR}/build.log' >&2
  exit 1
fi"

# 5. Roll out with the stack files of this very commit. From here on
# deploy-remote.sh owns the container: health check and rollback.
phase=rollout
set +e
remote "set -eu
cd ${dir_q}
cp ${src}/compose.yaml ${src}/deploy/deploy-remote.sh .
IMAGE_REPO=${IMAGE_REPO} IMAGE_TAG=${tag} HOST_PORT=${HOST_PORT} STANDBY_PORT=${STANDBY_PORT} bash deploy-remote.sh"
rc=$?
set -e

# 6. Keep the newest three local images (never the one now deployed).
if ((rc == 0)); then
  remote "cd ${dir_q}
docker image ls ${IMAGE_REPO} --format '{{.Tag}}' | grep '^sha-' | grep -vx ${tag} | tail -n +${KEEP} |
  while read -r t; do docker image rm ${IMAGE_REPO}:\$t >/dev/null 2>&1 || true; done"
fi

case $rc in
  0) health=ok ;;
  1) health="failed, previous version still serving (or none to roll back to)" ;;
  2) health="failed, rollback failed too: the site is down" ;;
  *) health="unknown (exit ${rc})" ;;
esac
((dry_run)) && health="dry run"
echo "Result: ${image} on 127.0.0.1:${HOST_PORT}, health: ${health}"

# 7. The public answer carries headers from nginx and Cloudflare too, which
# this script never touches: compare them with deploy/security-headers.json
# like the Actions deploy does. Only for the two ports a public name points at.
case $HOST_PORT in
  3002) public_url=https://yannikwuenker.de environment=production ;;
  3014) public_url=https://beta.yannikwuenker.de environment=beta ;;
  *) public_url= ;;
esac
if ((rc == 0 && !dry_run)) && [[ -n $public_url ]]; then
  BASE_URL=$public_url ENVIRONMENT=$environment bash scripts/uptime.sh headers ||
    die "${public_url} runs ${image}, but its headers differ from deploy/security-headers.json (see above)."
fi
exit "$rc"
