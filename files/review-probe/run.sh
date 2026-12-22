#!/usr/bin/env bash
set -euo pipefail
E="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$E"
cp review-probe/entry.tsx apps/example/src/index.tsx
cp review-probe/SceneDelegate.swift "apps/example/NitroUI Example/SceneDelegate.swift"
echo 'ARCHS = arm64' > /tmp/probe-sim.xcconfig
export XCODE_XCCONFIG_FILE=/tmp/probe-sim.xcconfig
(cd apps/example && bun run nitro-ui ios --release --build-only) > "$E/build.log" 2>&1 || { echo BUILD_FAILED; tail -120 "$E/build.log"; exit 1; }
app="apps/example/.nitro/build/Build/Products/Release-iphonesimulator/NitroUI Example.app"
id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
dev=$(xcrun simctl create probe com.apple.CoreSimulator.SimDeviceType.iPhone-17 2>/dev/null || xcrun simctl create probe com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro)
trap 'xcrun simctl shutdown "$dev" >/dev/null 2>&1 || true; xcrun simctl delete "$dev" >/dev/null 2>&1 || true' EXIT
xcrun simctl boot "$dev" || true
xcrun simctl bootstatus "$dev" -b > "$E/boot.log" 2>&1
xcrun simctl install "$dev" "$app"
data=$(xcrun simctl get_app_container "$dev" "$id" data)
rm -f "$data/Documents/probe.json"
xcrun simctl launch "$dev" "$id" > "$E/launch.log" 2>&1
for i in $(seq 1 120); do
  [ -f "$data/Documents/probe.json" ] && break
  sleep 0.5
done
xcrun simctl io "$dev" screenshot "$E/final.png" >/dev/null 2>&1 || true
if [ ! -f "$data/Documents/probe.json" ]; then echo NO_REPORT; exit 1; fi
echo "REVISION $(git rev-parse HEAD)"
echo "REPORT $(cat "$data/Documents/probe.json")"
