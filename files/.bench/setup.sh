#!/usr/bin/env bash
set -euxo pipefail
HEAD_DIR=$(pwd)
W=/tmp/nitro-header-bench
rm -rf "$W"; mkdir -p "$W/apps"
command -v cmake >/dev/null || brew install cmake
command -v ninja >/dev/null || brew install ninja
if [ "$(git rev-parse --is-shallow-repository)" = true ]; then git fetch --unshallow || true; fi
git fetch --no-tags https://github.com/margelo/nitro-ui.git main
BASE=$(git merge-base HEAD FETCH_HEAD)
HEADSHA=$(git rev-parse HEAD)
echo "base=$BASE head=$HEADSHA" | tee "$W/revisions.txt"
test "$BASE" != "$HEADSHA"
# sanity: base lacks the renderer change, head has it
! git show "$BASE:packages/nitro-ui-renderer/Sources/NitroUIRenderer/CustomViewController.swift" | grep -q publishedSafeAreaInsets
grep -q publishedSafeAreaInsets packages/nitro-ui-renderer/Sources/NitroUIRenderer/CustomViewController.swift
git worktree add --detach "$W/baseline" "$BASE"
git worktree add --detach "$W/candidate" "$HEADSHA"
for c in "$W/baseline" "$W/candidate"; do
  (cd "$c" && git submodule update --init --recursive && bun install)
done
# Both builds use the head's fixture scripts (base has none), as the PR README does.
bash "$HEAD_DIR/scripts/performance/ios/header/build.sh" "$W/baseline" baseline "$W/apps/baseline.app"
bash "$HEAD_DIR/scripts/performance/ios/header/build.sh" "$W/candidate" candidate "$W/apps/candidate.app"
ls -la "$W/apps"
