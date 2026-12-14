set +e
set -uo pipefail
exec 2>&1
echo "REVIEW-START"
EV="${EVIDENCE_DIR:-$PWD/.review-evidence}"; mkdir -p "$EV"
if [ ! -f packages/nitro-ui-runtime/android/src/main/java/com/margelo/nitroui/runtime/NitroApplication.kt ]; then echo 'SKIP: base has no NitroApplication'; exit 0; fi
ROOT="$PWD"
INIT="$ROOT/scripts/android/maven-central-mirror.init.gradle"
mkdir -p packages/nitro-ui-runtime/android/src/test/java/com/margelo/nitroui/runtime
cp .review/ReviewEarlyFinishTest.kt packages/nitro-ui-runtime/android/src/test/java/com/margelo/nitroui/runtime/ReviewEarlyFinishTest.kt
cd apps/example/android || { echo 'no android dir'; exit 2; }
status=1
for attempt in 1 2 3; do
  ./gradlew --init-script "$INIT" :runtime:testDebugUnitTest --tests 'com.margelo.nitroui.runtime.*' --continue > "$EV/gradle-$attempt.log" 2>&1
  status=$?
  cp "$EV/gradle-$attempt.log" "$EV/gradle.log"
  echo "attempt $attempt gradle exit=$status"
  if [ "$status" = 0 ]; then break; fi
  if grep -qE 'Could not download|Could not GET|Too Many Requests|Could not resolve all' "$EV/gradle.log"; then echo 'download failure, retrying'; sleep $((attempt*30)); continue; fi
  break
done
cd "$ROOT"
echo "gradle exit=$status"
mkdir -p "$EV/xml"
find . -path '*test-results/testDebugUnitTest*' -name 'TEST-*.xml' -not -path './node_modules/*' -exec cp {} "$EV/xml/" \; 2>/dev/null
python3 -I .review/summarize.py "$EV/xml"
if [ "$status" != 0 ]; then
  echo '--- gradle errors ---'
  grep -E 'FAILED|error:|^e: |What went wrong|Exception' -A3 "$EV/gradle.log" | head -40
  echo '--- gradle tail ---'
  tail -25 "$EV/gradle.log"
fi
exit $status