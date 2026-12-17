#!/bin/bash
set -u
E=${EVIDENCE_DIR:-/tmp/evidence}; mkdir -p "$E"
B=ftest/build; mkdir -p "$B"
xcrun swiftc --version 2>&1 | head -2
OUT=$B/NitroUIWidgetBundle.swift bun ftest/gen.ts ftest/widgets/a.widget.tsx ftest/widgets/b.widget.tsx > "$E/gen.log" 2>&1
echo "gen exit=$?"; tail -5 "$E/gen.log"
cp "$B/NitroUIWidgetBundle.swift" "$E/" 2>/dev/null
SRC=packages/nitro-ui-widgets/extension/NitroWidgetConfiguration.swift
echo '--- range sanity (first line of each copied range) ---'
sed -n '34p;81p;125p;589p' "$SRC"
{ cat ftest/stub_head.swift; sed -n '34,47p' "$SRC"; sed -n '81,93p' "$SRC"; sed -n '125,182p' "$SRC"; sed -n '589,612p' "$SRC" | sed 's/NitroWidgets\.WidgetFamily(/NitroWidgetFamilyStub(/'; } > "$B/stub.swift"
cp "$B/stub.swift" "$E/"
SDK=$(xcrun --sdk iphonesimulator --show-sdk-path)
T=arm64-apple-ios16.0-simulator
xcrun swiftc -sdk "$SDK" -target $T -swift-version 5 -parse-as-library -module-name NitroUIAppWidgets -emit-module -emit-module-path "$B/NitroUIAppWidgets.swiftmodule" "$B/stub.swift" > "$E/stub.log" 2>&1
echo "stub module exit=$?"; grep -E 'error:' -A3 "$E/stub.log" | head -40
xcrun swiftc -sdk "$SDK" -target $T -swift-version 5 -parse-as-library -typecheck -I "$B" "$B/NitroUIWidgetBundle.swift" > "$E/gen-typecheck.log" 2>&1
rc=$?
echo "generated bundle typecheck exit=$rc"; grep -E 'error:' -A3 "$E/gen-typecheck.log" | head -60
echo '--- generated recommendations excerpt ---'
grep -n -A3 'AppIntentRecommendation(intent' "$B/NitroUIWidgetBundle.swift" | head -12
exit $rc
