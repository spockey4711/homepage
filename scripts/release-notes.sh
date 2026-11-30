#!/usr/bin/env bash
# Prints the changes a production release would ship, as Markdown: every pull
# request merged into main between the commit production runs now and the one
# about to be released (docs/DEPLOY.md, section 13). release.yml writes it to
# the run summary, which is what Yannik sees on the approval page.
#
# Usage: scripts/release-notes.sh <from> <to> [repo-url]
#   from      commit or image tag (sha-<7>) running in production; may be empty
#   to        commit to release
#   repo-url  e.g. https://github.com/spockey4711/homepage, for PR links
# Needs the full history (actions/checkout with fetch-depth: 0).
set -euo pipefail

from=${1#sha-}
to=$2
repo=${3:-}

link() { # <number>
  if [[ -n $repo ]]; then printf '[#%s](%s/pull/%s)' "$1" "$repo" "$1"; else printf '#%s' "$1"; fi
}

if [[ -n $from ]] && git cat-file -e "${from}^{commit}" 2>/dev/null; then
  if [[ $(git rev-parse "$from") == $(git rev-parse "$to") ]]; then
    echo "Live läuft schon dieser Stand, nichts Neues."
    exit 0
  fi
  range=("${from}..${to}")
else
  echo "_Live-Version unbekannt, hier die letzten 10 Änderungen auf main._"
  echo
  range=(-10 "${to}")
fi

# First-parent history of main: merge commits stand for whole pull requests,
# anything else was committed to main directly.
count=0
while IFS=$'\x1f' read -r -d $'\x1e' subject body; do
  subject=${subject#$'\n'}
  if [[ $subject =~ ^Merge\ pull\ request\ \#([0-9]+) ]]; then
    title=$(printf '%s\n' "$body" | sed -n '/./{p;q;}')
    printf -- '- %s %s\n' "${title:-$subject}" "$(link "${BASH_REMATCH[1]}")"
  else
    printf -- '- %s\n' "$subject"
  fi
  count=$((count + 1))
done < <(git log --first-parent --format='%s%x1f%b%x1e' "${range[@]}")

if ((count == 0)); then echo "Keine Änderungen gefunden."; fi
