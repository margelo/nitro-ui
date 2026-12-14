#!/usr/bin/env bash
set -u
root=$(pwd)
ev="${EVIDENCE_DIR:-$root/.pr-test/evidence}"; mkdir -p "$ev"
chmod +x "$root/.pr-test/bin/adb"
export PATH="$root/.pr-test/bin:$PATH"
export FAKE_ADB_STATE="$ev/adb-state"
fail=0

run_case() { # name want(ok|err) text
  local name=$1 want=$2 text=$3
  rm -rf "$FAKE_ADB_STATE"; mkdir -p "$FAKE_ADB_STATE"
  local out="$ev/$name.json"; rm -f "$out"
  SCENARIO=$name timeout 60 bun scripts/performance/launch.ts emulator-5554 com.margelo.nitroui.example.candidate "$out" 128 application-start >"$ev/$name.log" 2>&1
  local code=$?
  cp "$FAKE_ADB_STATE/calls" "$ev/$name.calls" 2>/dev/null
  if [ "$want" = ok ]; then
    if [ $code -eq 0 ] && grep -qF "$text" "$out" 2>/dev/null; then echo "PASS $name: exit 0, file=$(cat "$out")"; else echo "FAIL $name: exit $code, file=$(cat "$out" 2>/dev/null), log: $(grep -m2 -E 'rror' "$ev/$name.log" | cut -c1-200)"; fail=1; fi
  else
    if [ $code -ne 0 ] && grep -qF "$text" "$ev/$name.log"; then echo "PASS $name: exit $code, '$(grep -m1 -oF "$text" "$ev/$name.log")'"; else echo "FAIL $name: exit $code, expected '$text', log: $(grep -m2 -E 'rror' "$ev/$name.log" | cut -c1-200)"; fail=1; fi
  fi
}

run_case happy ok '{"metrics":{"applicationStartMs":13.25}}'
echo "happy adb call order:"; sed 's/^/  /' "$ev/happy.calls"
run_case slow ok '"applicationStartMs":13.25'
echo "slow state polls: $(grep -c 'state true' "$ev/slow.calls")"
run_case otherpid err 'The Activity opened in another process than NitroApplication.start'
run_case missing err 'This revision has no NitroApplication to start'
run_case twice err 'it ran 2 times'
run_case never err 'it ran 0 times'

# End-to-end pairing through application_start.py with the real launch.ts
rm -rf "$FAKE_ADB_STATE"; mkdir -p "$FAKE_ADB_STATE"
ANDROID_SERIAL=emulator-5554 SCENARIO=happy timeout 300 python3 scripts/performance/application_start.py --pairs 4 --output "$ev/pipeline" >"$ev/pipeline.out" 2>"$ev/pipeline.err"
code=$?
echo "application_start.py exit $code"
if [ $code -eq 0 ]; then
  cat "$ev/pipeline.out"
  python3 - "$ev/pipeline" "$ev/pipeline.out" <<'EOF' || fail=1
import json, sys, pathlib
d = pathlib.Path(sys.argv[1]); rep = json.loads(pathlib.Path(sys.argv[2]).read_text())
rows = [json.loads(l) for l in (d / 'raw.jsonl').read_text().splitlines()]
firsts = [r['variant'] for r in rows if r['position'] == 1]
print('raw rows', len(rows), 'first per pair', firsts)
assert len(rows) == 8, len(rows)
assert all(a != b for a, b in zip(firsts, firsts[1:])), 'not alternating'
assert rep['medianMs'] == {'baseline': 12.5, 'candidate': 13.25}, rep['medianMs']
assert abs(rep['change']['changePct'] - 6.0) < 1e-9, rep['change']
print('PASS pipeline')
EOF
else
  tail -5 "$ev/pipeline.err"; fail=1
fi
exit $fail
