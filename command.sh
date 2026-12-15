set -uo pipefail
mkdir -p "$EVIDENCE_DIR"
F=fixture-typography
C=packages/nitro-ui-renderer/Sources/NitroUIRenderer/Components
cp "$C/FontVariants.swift" "$C/TextLine.swift" "$F/" || { echo 'sources missing (expected on base)'; exit 3; }
SDK=$(xcrun --sdk iphonesimulator --show-sdk-path)
ARCH=$(uname -m)
if ! xcrun --sdk iphonesimulator swiftc -swift-version 5 -enable-upcoming-feature InternalImportsByDefault -target "$ARCH-apple-ios17.0-simulator" -sdk "$SDK" "$F"/*.swift -o "$F/typo" > "$EVIDENCE_DIR/compile.log" 2>&1; then echo COMPILE_FAILED; tail -40 "$EVIDENCE_DIR/compile.log"; exit 2; fi
UDID=$(xcrun simctl list devices available -j | python3 -I -c 'import json,sys
d=json.load(sys.stdin)["devices"]
c=[(rt,x["udid"]) for rt,devs in d.items() if "iOS" in rt for x in devs if x.get("isAvailable") and "iPhone" in x["name"]]
c.sort()
print(c[-1][1] if c else "")')
if [ -z "$UDID" ]; then echo NO_SIMULATOR; xcrun simctl list > "$EVIDENCE_DIR/simctl.txt"; exit 4; fi
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b > "$EVIDENCE_DIR/boot.log" 2>&1
xcrun simctl spawn "$UDID" "$PWD/$F/typo" 2>"$EVIDENCE_DIR/spawn-stderr.log" | tee "$EVIDENCE_DIR/typography.txt"
rc=${PIPESTATUS[0]}
echo "exit=$rc"
xcrun simctl shutdown "$UDID" || true
exit $rc