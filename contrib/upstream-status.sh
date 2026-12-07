#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Show what the upstreams have that this repository has not looked at yet.
#
#   contrib/upstream-status.sh
#
# This repository does not carry the upstreams' history; contrib/upstream.env names the
# exact upstream commits its code is based on or was last compared with. The script fetches
# the upstreams into refs/upstream/* (nothing else in the clone changes) and prints:
#   - newer mempool/mempool releases than MEMPOOL_BASE (UPSTREAM.md says how to take one in);
#   - for each fork, the commits after the one last compared with.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
# shellcheck source=contrib/upstream.env
. contrib/upstream.env

git fetch -q --no-tags "$MEMPOOL_URL" '+refs/tags/v3.*:refs/upstream/mempool/tags/v3.*'

[ "$(git rev-parse "refs/upstream/mempool/tags/$MEMPOOL_BASE^{commit}")" = "$MEMPOOL_BASE_COMMIT" ] \
  || { echo "mempool's $MEMPOOL_BASE no longer points to $MEMPOOL_BASE_COMMIT (re-tagged upstream?)" >&2; exit 1; }
echo "based on mempool/mempool $MEMPOOL_BASE ($MEMPOOL_BASE_COMMIT)"
newer=$(git for-each-ref --format='%(refname:strip=4)' 'refs/upstream/mempool/tags/' \
  | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | sort -V \
  | awk -v b="$MEMPOOL_BASE" 'f { print } $0 == b { f = 1 }')
if [ -z "$newer" ]; then
  echo "  no newer release"
else
  while read -r t; do
    echo "  newer release: $t   (to take in: git diff $MEMPOOL_BASE_COMMIT refs/upstream/mempool/tags/$t)"
  done <<<"$newer"
fi

fork() {  # name url branch seen-commit
  local name=$1 url=$2 branch=$3 seen=$4 ref=refs/upstream/$1/$3 missing
  echo
  git fetch -q --no-tags "$url" "+refs/heads/$branch:$ref"
  if ! git merge-base --is-ancestor "$seen" "$ref" 2>/dev/null; then
    echo "$name $branch no longer contains ${seen:0:9} (history rewritten upstream?): compare by hand"
    return
  fi
  echo "compared with $name $branch up to ${seen:0:9}"
  missing=$(git log --reverse --no-merges --format='  %h %ad %an: %s' --date=short "$seen..$ref")
  if [ -z "$missing" ]; then
    echo "  no newer commits"
  else
    echo "  newer commits (each: git show <commit>):"
    echo "$missing"
  fi
}
fork jasonsopko "$JASON_URL" "$JASON_BRANCH" "$JASON_SEEN_COMMIT"
fork horizon "$HORIZON_URL" "$HORIZON_BRANCH" "$HORIZON_SEEN_COMMIT"
fork paulscode "$PAULSCODE_URL" "$PAULSCODE_BRANCH" "$PAULSCODE_SEEN_COMMIT"
