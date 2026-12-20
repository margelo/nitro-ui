#!/bin/bash
set -u -o pipefail
E="${EVIDENCE_DIR:-/tmp/evidence}"; mkdir -p "$E"
cd packages/nitro-ui-cli
XC=$(bun tests/xcconfigProbe.ts "$E/expected.json" 2>"$E/probe-warnings.log" | tail -n1) || { echo 'probe script failed'; tail -20 "$E/probe-warnings.log"; exit 2; }
cp "$XC" "$E/NitroUI.xcconfig"
echo '--- generated NITRO_PUBLIC/ENV lines'
grep -E '^NITRO_(PUBLIC|ENV)_' "$XC"
echo '--- warnings (first words)'
cut -c1-70 "$E/probe-warnings.log"
P="$PWD/tests/fixtures-probe/Probe.xcodeproj"
for C in Release Debug; do
  xcodebuild -project "$P" -target Probe -configuration "$C" -showBuildSettings -xcconfig "$XC" > "$E/settings-$C.txt" 2>"$E/xcodebuild-$C.err" || { echo "xcodebuild $C failed"; tail -20 "$E/xcodebuild-$C.err"; exit 3; }
done
echo '--- xcodebuild Release NITRO_ lines'
grep -E '^\s+NITRO_(PUBLIC|ENV)_' "$E/settings-Release.txt"
echo '--- check'
bun tests/xcconfigCheck.ts "$E/expected.json" "$XC" "$E/settings-Release.txt" "$E/settings-Debug.txt"; rc=$?
bun test tests/xcodeSettings.test.ts > "$E/unit.log" 2>&1; echo "unit tests exit $?"; tail -4 "$E/unit.log"
exit $rc
