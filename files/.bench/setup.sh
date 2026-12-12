#!/bin/bash
set -euxo pipefail
ROOT=$(pwd)
PARENT=$(cd .. && pwd)
B="$PARENT/cmp-baseline"
C="$PARENT/cmp-candidate"
for d in "$B" "$C"; do git worktree remove --force "$d" 2>/dev/null || rm -rf "$d"; done
git worktree prune
git worktree add --detach "$B" HEAD
git worktree add --detach "$C" HEAD
python3 -I "$ROOT/.bench/revert_to_base.py" "$B"
echo "== baseline diff vs head (should be only the two native listener files) =="
git -C "$B" diff --stat
for d in "$B" "$C"; do
  git -C "$d" submodule update --init --recursive
  python3 "$ROOT/scripts/performance/composition/stage.py" "$d"
  (cd "$d" && bun install)
  (cd "$d/apps/example" && bun run nitro-ui ios --release --build-only)
done
APP="apps/example/.nitro/build/Build/Products/Release-iphonesimulator/NitroUI Example.app"
ls -d "$B/$APP" "$C/$APP"
