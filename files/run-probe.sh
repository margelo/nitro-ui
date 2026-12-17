#!/usr/bin/env bash
E="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$E"
ROOT=$(pwd)
status=0
run() {
  local name=$1 dir=$2; shift 2
  ( cd "$ROOT/$dir" && "$@" ) > "$E/$name.log" 2>&1
  local r=$?
  echo "=== $name exit=$r"
  grep -E '^\s*\((pass|fail)\)|error:|Expected|Received|[0-9]+ (pass|fail)|PROBE entry|registerWidgets' "$E/$name.log" | head -60
  [ $r -ne 0 ] && status=1
}
run widgets-link packages/nitro-ui-widgets bun test tests/link.test.tsx
run widgets-suite packages/nitro-ui-widgets bun test
run swiftui-suite packages/nitro-ui-swiftui bun test
run cli-scheme packages/nitro-ui-cli bun test tests/schemeEntry.test.ts tests/iosWidgetsProject.test.ts tests/xcodeSettings.test.ts
exit $status
