#!/bin/bash
set -o pipefail
EV="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$EV"
cd "$(dirname "$0")"
UDID=$(xcrun simctl list devices available -j | python3 -c "import json,sys
d=json.load(sys.stdin)['devices']
c=[x['udid'] for k,v in sorted(d.items(),reverse=True) if 'iOS' in k for x in v if 'iPhone' in x['name']]
print(c[0] if c else '')")
echo "simulator=$UDID"
if [ -z "$UDID" ]; then echo 'no iPhone simulator available'; exit 2; fi
xcodebuild -list > "$EV/schemes.txt" 2>&1
SCHEME=ImageFixture
grep -q 'ImageFixture-Package' "$EV/schemes.txt" && SCHEME=ImageFixture-Package
echo "scheme=$SCHEME"
xcodebuild test -scheme "$SCHEME" -destination "id=$UDID" -resultBundlePath "$EV/result-$$.xcresult" > "$EV/xcodebuild.log" 2>&1
status=$?
grep -E "Test Case .*(passed|failed)|error:|COVERED|DETACHED|LOADER_WHILE_HIDDEN|Executed|TEST (SUCCEEDED|FAILED)" "$EV/xcodebuild.log" | head -60
if ! grep -q 'Test Case' "$EV/xcodebuild.log"; then tail -40 "$EV/xcodebuild.log"; fi
exit $status
