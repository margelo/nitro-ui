set -o pipefail
E="${EVIDENCE_DIR:-/tmp/evidence}"; mkdir -p "$E"
rt=$(xcrun simctl list runtimes -j | python3 -I -c 'import json,sys; r=[x for x in json.load(sys.stdin)["runtimes"] if x.get("platform")=="iOS" and x.get("isAvailable")]; print(r[-1]["identifier"])')
dt=$(xcrun simctl list runtimes -j | python3 -I -c 'import json,sys; rt=sys.argv[1]; r=[x for x in json.load(sys.stdin)["runtimes"] if x["identifier"]==rt][0]; d=[t["identifier"] for t in r.get("supportedDeviceTypes",[]) if t["name"].startswith("iPhone") and "Pro" not in t["name"] and "SE" not in t["name"]]; print(d[-1])' "$rt")
echo "runtime=$rt devicetype=$dt"
udid=$(xcrun simctl create "Harness Probe" "$dt" "$rt")
xcrun simctl bootstatus "$udid" -b > "$E/boot.log" 2>&1
cd apps/example
bun run nitro-ui test --platform ios --device "$udid" --test-timeout 20000 image-hidden > "$E/harness.log" 2>&1
status=$?
grep -E 'PASS|FAIL|✓|✕|requests|Expected|Received|expect|Tests|error|Error' "$E/harness.log" | tail -60
echo "exit=$status"
xcrun simctl shutdown "$udid" >/dev/null 2>&1; xcrun simctl delete "$udid" >/dev/null 2>&1
exit $status