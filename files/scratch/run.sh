#!/bin/bash
set -u
E="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$E/gen" "$E/stub" "$E/logs"
bun scratch/gen.ts "$E/gen" 2>&1 | tee "$E/logs/gen.log"
SDK=$(xcrun --sdk iphonesimulator --show-sdk-path)
T=arm64-apple-ios16.0-simulator
xcrun swiftc --version 2>&1 | head -2
echo "SDK: $SDK"
if ! xcrun swiftc -swift-version 6 -sdk "$SDK" -target "$T" -parse-as-library -emit-module -module-name NitroUIAppWidgets -emit-module-path "$E/stub/NitroUIAppWidgets.swiftmodule" scratch/Stub.swift > "$E/logs/stub.log" 2>&1; then
  echo "HARNESS: stub module failed to build"; head -40 "$E/logs/stub.log"; exit 2
fi
echo "stub module built"
fails=0
for f in staticOnly example alltypes keywords members; do
  if [ ! -f "$E/gen/$f.swift" ]; then echo "MISSING $f"; fails=$((fails+1)); continue; fi
  if xcrun swiftc -typecheck -swift-version 6 -sdk "$SDK" -target "$T" -parse-as-library -module-name NitroUIWidgets -I "$E/stub" "$E/gen/$f.swift" > "$E/logs/$f.log" 2>&1; then
    echo "PASS typecheck $f"
  else
    echo "FAIL typecheck $f"; fails=$((fails+1))
    grep -E 'error:' "$E/logs/$f.log" | head -12
  fi
done
echo "--- example.swift entry excerpt ---"
sed -n '1,30p' "$E/gen/example.swift" 2>/dev/null
echo "failures: $fails"
exit $fails
