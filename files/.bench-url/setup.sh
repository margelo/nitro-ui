#!/bin/bash
set -euo pipefail
root=$(pwd)
work="$root/../url-bench"
git submodule update --init --recursive
rm -rf "$work"
mkdir -p "$work"
for arm in baseline candidate; do
  rsync -a --exclude node_modules --exclude .nitro "$root/" "$work/$arm/"
done
# Baseline = head checkout with the PR's only production change reverted to the base revision.
cp "$root/.bench-url/base_webURL.ts" "$work/baseline/packages/nitro-ui-runtime/src/webURL.ts"
if cmp -s "$work/baseline/packages/nitro-ui-runtime/src/webURL.ts" "$work/candidate/packages/nitro-ui-runtime/src/webURL.ts"; then
  echo 'baseline and candidate webURL.ts are identical' >&2; exit 1
fi
grep -q deferWrites "$work/candidate/packages/nitro-ui-runtime/src/webURL.ts"
! grep -q deferWrites "$work/baseline/packages/nitro-ui-runtime/src/webURL.ts"
echo "ARCHS = $(uname -m)" > "$work/simulator.xcconfig"
export XCODE_XCCONFIG_FILE="$work/simulator.xcconfig"
for arm in baseline candidate; do
  # Both arms embed the head's workloads, entry and driver, as in the documented paired procedure.
  python3 "$root/scripts/performance/ios/harness/stage.py" "$work/$arm" --arm "$arm"
  (cd "$work/$arm" && bun install)
  (cd "$work/$arm/apps/example" && bun run nitro-ui ios --release --build-only > "$work/build-$arm.log" 2>&1) || { tail -150 "$work/build-$arm.log"; exit 1; }
  test -f "$work/$arm/apps/example/.nitro/build/Build/Products/Release-iphonesimulator/NitroUI Example.app/main.hbc"
  echo "Built Release $arm"
done
