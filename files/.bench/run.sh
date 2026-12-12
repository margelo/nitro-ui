#!/bin/bash
set -uo pipefail
ROOT=$(pwd)
PARENT=$(cd .. && pwd)
APP="apps/example/.nitro/build/Build/Products/Release-iphonesimulator/NitroUI Example.app"
for arm in baseline candidate; do
  test -d "$PARENT/cmp-$arm/$APP" || { echo "Missing build for $arm"; exit 1; }
done
IFS='|' read -r DT RT DTNAME RTVER < <(python3 -I "$ROOT/.bench/pick_sim.py")
UDID=$(xcrun simctl create "Composition benchmark" "$DT" "$RT")
cleanup() { xcrun simctl shutdown "$UDID" >/dev/null 2>&1; xcrun simctl delete "$UDID" >/dev/null 2>&1; }
trap cleanup EXIT
xcrun simctl bootstatus "$UDID" -b >/dev/null
RES=$(mktemp)
run_one() { # arm warmup
  local out err rc
  err=$(mktemp)
  out=$(python3 "$ROOT/scripts/performance/composition/run.py" ios "$UDID" "$PARENT/cmp-$1/$APP" 2>"$err"); rc=$?
  python3 -I -c 'import json,sys
arm,warm,out,rc,err=sys.argv[1:6]
try: rep=json.loads(out.strip().splitlines()[-1])
except Exception: rep={"error":"unparsed","raw":out}
print(json.dumps({"arm":arm,"warmup":warm=="1","rc":int(rc),"report":rep,"stderr":open(err).read()}))' "$1" "$2" "$out" "$rc" "$err" >> "$RES"
  echo "$1 warmup=$2 rc=$rc $out"
}
run_one baseline 1
run_one candidate 1
for i in 1 2 3 4 5; do
  if (( i % 2 )); then run_one baseline 0; run_one candidate 0; else run_one candidate 0; run_one baseline 0; fi
done
python3 -I "$ROOT/.bench/summarize.py" "$RES"
echo
echo "== Environment =="
echo "Simulator: $DTNAME, iOS $RTVER ($UDID)"
sw_vers
xcodebuild -version
uname -m
sysctl -n machdep.cpu.brand_string 2>/dev/null
bun --version
echo "Build: Release (bun run nitro-ui ios --release --build-only), head=$(git rev-parse HEAD), baseline=head with the PR's native listener changes reverted"
