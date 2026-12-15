#!/usr/bin/env bash
set -u
E="${EVIDENCE_DIR:-/tmp/evidence}"; mkdir -p "$E"
cd "$(dirname "$0")"
ARGS="--no-daemon --configuration-cache --configuration-cache-problems=fail --stacktrace"

diag() {
  local log=$1
  grep -E "Configuration cache entry|Reusing configuration cache|invocation of|Cannot convert|BUILD (SUCCESSFUL|FAILED)" "$log" | head -8
  grep -A6 "What went wrong" "$log" | head -14
  grep -E "^Caused by|^e: " "$log" | sort -u | head -10
}

check_outputs() {
  local tag=$1
  find build/out -type f 2>/dev/null | sort > "$E/$tag-files.txt"
  (cd build/out 2>/dev/null && find . -type f | sort | xargs -r sha256sum) > "$E/$tag-sha.txt"
  echo "[$tag] output files:"; sed 's/^/  /' "$E/$tag-files.txt"
  for f in build/out/drawable/a.xml build/out/raw/com_margelo_nitroui_assets.xml build/out/drawable-hdpi/x.png build/out/font/f.ttf; do
    if [ -f "$f" ]; then echo "[$tag] PASS exists $f"; else echo "[$tag] FAIL missing $f"; fi
  done
  for f in build/out/drawable/._a.xml build/out/drawable-hdpi/._x.png; do
    if [ -e "$f" ]; then echo "[$tag] FAIL unexpected $f"; else echo "[$tag] PASS absent $f"; fi
  done
  if [ -e build/out/drawable/.hidden.xml ]; then echo "[$tag] NOTE .hidden.svg converted to drawable/.hidden.xml"; else echo "[$tag] NOTE .hidden.svg skipped"; fi
}

./gradlew --no-daemon --stacktrace -p ../packages/nitro-ui-cli/android/gradle-plugin compileKotlin > "$E/run0-plugin.log" 2>&1; r0=$?
echo "run0 (plugin compileKotlin) exit=$r0"
diag "$E/run0-plugin.log"

./gradlew genImages $ARGS > "$E/run1.log" 2>&1; r1=$?
echo "run1 (store) exit=$r1"
diag "$E/run1.log"
check_outputs run1

./gradlew genImages $ARGS --rerun-tasks > "$E/run2.log" 2>&1; r2=$?
echo "run2 (reuse, rerun-tasks) exit=$r2"
diag "$E/run2.log"
check_outputs run2

rm -rf build/out
./gradlew genImages --no-daemon --no-configuration-cache --rerun-tasks > "$E/run3.log" 2>&1; r3=$?
echo "run3 (no CC) exit=$r3"
[ $r3 -ne 0 ] && diag "$E/run3.log"
check_outputs run3
if [ -s "$E/run2-sha.txt" ] && diff -q "$E/run2-sha.txt" "$E/run3-sha.txt" >/dev/null; then echo "SAME BYTES CC vs no-CC"; else echo "DIFF-OR-EMPTY CC vs no-CC"; diff "$E/run2-sha.txt" "$E/run3-sha.txt" | head; fi
echo "SUMMARY r0=$r0 r1=$r1 r2=$r2 r3=$r3"
exit 0
