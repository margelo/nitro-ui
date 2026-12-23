#!/bin/bash
set -euo pipefail

probes=$(cd "$(dirname "$0")" && pwd)
root=$(git -C "$probes" rev-parse --show-toplevel)
revision=${1:-HEAD}
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
git -C "$root" archive "$revision" | tar -xf - -C "$scratch"
cd "$scratch"
bun install --ignore-scripts --frozen-lockfile
cp "$probes"/probe-entry.js packages/bundler/
cp "$probes"/probe-{release,cli}.mjs .

native=packages/nitro-ui-dev/Sources/NitroUIDebugger
support=packages/nitro-ui-core/Sources/NitroUIDebuggerSupport
flags=(-DNITRO_UI_DEV_TOOLS=1 -std=c++20 "-I$native" "-I$support/include")
clang++ "${flags[@]}" -c "$native"/{Core,RoutingThread,Json,Types,Hello,NativeApi,BlobSink}.cpp "$support"/{YYJSON,JsonValues}.cpp
for test in switch native; do
  clang++ "${flags[@]}" "$probes/probe-$test.cpp" ./*.o -o "probe-$test"
done
clang++ "${flags[@]}" -fobjc-arc -framework Foundation -I"$native/include" -I"$probes/fixture" \
  "$probes/probe-ios.mm" "$native/DebuggerSocket.mm" ./*.o -o probe-ios

failures=0
run_probe() {
  printf '\nRunning %s\n' "$*"
  if ! "$@"; then
    failures=$((failures + 1))
  fi
}
run_probe bun probe-release.mjs
run_probe bun probe-cli.mjs
run_probe ./probe-switch
run_probe ./probe-native
run_probe ./probe-ios
printf '\n%d of 5 probes failed\n' "$failures"
exit "$((failures > 0))"
