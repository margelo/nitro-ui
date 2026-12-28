#!/bin/bash
set -u
E="$EVIDENCE_DIR"
mkdir -p "$E"
S="$E/summary.txt"
: > "$S"
note() { echo "$*" >> "$S"; }
note "start $(date +%T)"
xcrun simctl list runtimes > "$E/runtimes.txt" 2>&1
device=$(xcrun simctl create "Nitro UI Harness" com.apple.CoreSimulator.SimDeviceType.iPhone-17 com.apple.CoreSimulator.SimRuntime.iOS-27-0 2>"$E/create1.err")
if [ -z "$device" ]; then
  rt=$(xcrun simctl list runtimes -j | python3 -I -c 'import json,sys; d=json.load(sys.stdin); r=[x for x in d["runtimes"] if x.get("isAvailable") and x.get("platform")=="iOS"]; print(r[-1]["identifier"])' 2>>"$E/create2.err")
  for dt in iPhone-17 iPhone-17-Pro iPhone-16 iPhone-16-Pro iPhone-15; do
    device=$(xcrun simctl create "Nitro UI Harness" com.apple.CoreSimulator.SimDeviceType.$dt "$rt" 2>>"$E/create2.err")
    [ -n "$device" ] && { note "device type $dt runtime $rt"; break; }
  done
fi
note "device=$device"
if [ -z "$device" ]; then note "no device"; cat "$E/create1.err" "$E/create2.err" >> "$S" 2>/dev/null; exit 3; fi
cd apps/example
bun run test:ios --device "$device" list-resize-in-layout-pass > "$E/target.log" 2>&1 </dev/null
t=$?
note "target exit=$t $(date +%T)"
bun run test:ios --skip-build --device "$device" list-scroll-offset > "$E/control.log" 2>&1 </dev/null
c=$?
note "control exit=$c $(date +%T)"
xcrun simctl delete "$device" >/dev/null 2>&1
exit 0
