#!/bin/bash
set -uo pipefail
EVID="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$EVID"
cd fixture/glass-tint
UDID=$(xcrun simctl list devices available | grep -E '^[[:space:]]+iPhone' | head -1 | grep -oE '[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}')
echo "simulator: $UDID"
SCHEME=NitroGlassFixture
if xcodebuild -list 2>/dev/null | grep -q 'NitroGlassFixture-Package'; then SCHEME=NitroGlassFixture-Package; fi
echo "scheme: $SCHEME"
xcodebuild test -scheme "$SCHEME" -destination "id=$UDID" -derivedDataPath "$PWD/.dd" > "$EVID/xcodebuild.log" 2>&1
status=$?
grep -E "Test [Cc]ase .*(passed|failed)|: error:|TEST (SUCCEEDED|FAILED)|Executed [0-9]+ test" "$EVID/xcodebuild.log" | sort -u | head -40
echo "xcodebuild exit: $status"
exit $status
