#!/bin/bash
set -uo pipefail
EV="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$EV"
B=$(mktemp -d)
sed '/^internal import /d' packages/nitro-ui-glass/ios/HybridNativeLiquidGlassView.swift > "$B/HybridNativeLiquidGlassView.swift"
if ! xcrun --sdk macosx swiftc -swift-version 5 glass-harness/Stubs.swift "$B/HybridNativeLiquidGlassView.swift" glass-harness/main.swift -o "$B/glass-test" > "$EV/compile.log" 2>&1; then
  echo "HARNESS COMPILE FAILED"; tail -40 "$EV/compile.log"; exit 2
fi
"$B/glass-test" 2>&1 | tee "$EV/results.txt"
exit ${PIPESTATUS[0]}
