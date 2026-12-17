#!/bin/bash
set -u
EV="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$EV"
ROOT=$(pwd)
W="$ROOT/scratch-widgets"
OUT="$EV/swift"
mkdir -p "$OUT"
SDK=$(xcrun --sdk iphonesimulator --show-sdk-path)
ARCH=$(uname -m)
xcrun swiftc --version 2>&1 | head -2
fail=0
gen() {
  local name=$1; shift
  if bun packages/nitro-ui-cli/scratch/gen.ts "$OUT/$name.swift" "$@" > "$OUT/$name.gen.log" 2>&1; then
    tail -1 "$OUT/$name.gen.log"
  else
    echo "GEN FAIL $name"; tail -8 "$OUT/$name.gen.log"; fail=1
  fi
}
gen example "$ROOT/apps/widgets-example/widgets/Agenda.widget.tsx" "$ROOT/apps/widgets-example/widgets/Week.widget.tsx"
gen static "$ROOT/apps/widgets-example/widgets/Agenda.widget.tsx"
gen all "$W/All.widget.tsx"
gen keywords "$W/Keywords.widget.tsx"
for ver in 16.0 17.0; do
  T="$ARCH-apple-ios$ver-simulator"
  M="$OUT/mod-$ver"
  mkdir -p "$M"
  if ! xcrun --sdk iphonesimulator swiftc -emit-module -emit-module-path "$M/NitroUIAppWidgets.swiftmodule" -module-name NitroUIAppWidgets -parse-as-library -swift-version 5 -target "$T" -sdk "$SDK" "$W/stub/NitroUIAppWidgets.swift" > "$M/stub.log" 2>&1; then
    echo "STUB FAIL ios$ver"; grep -E 'error' "$M/stub.log" | head -10; fail=1; continue
  fi
  for c in example static all keywords; do
    if [ ! -f "$OUT/$c.swift" ]; then echo "SKIP $c (not generated)"; fail=1; continue; fi
    log="$OUT/$c-ios$ver.log"
    if xcrun --sdk iphonesimulator swiftc -typecheck -parse-as-library -swift-version 6 -enable-upcoming-feature MemberImportVisibility -target "$T" -sdk "$SDK" -I "$M" "$OUT/$c.swift" > "$log" 2>&1; then
      echo "PASS $c ios$ver (warnings: $(grep -c 'warning:' "$log"))"
      grep -E 'warning:' "$log" | sed 's#.*/swift/##' | sort -u | head -5
    else
      echo "FAIL $c ios$ver"
      grep -E 'error:' "$log" | sed 's#.*/swift/##' | sort -u | head -12
      fail=1
    fi
  done
done
echo "exit=$fail"
exit $fail
