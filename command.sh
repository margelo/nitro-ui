set +e +o pipefail
exec 2>&1
EV="${EVIDENCE_DIR:-$PWD/evidence}"
case "$EV" in /*) ;; *) EV="$PWD/$EV";; esac
mkdir -p "$EV"
TOP="$PWD"
cd apps/example/android || { echo 'cd failed'; exit 2; }
status=1
for attempt in 1 2 3; do
  status=0
  ./gradlew --no-daemon --console=plain :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.AriaHiddenFalseProbeTest' > "$EV/gradle-$attempt.log" 2>&1 || status=$?
  cp "$EV/gradle-$attempt.log" "$EV/gradle.log"
  if [ $status -ne 0 ] && grep -q '429' "$EV/gradle.log"; then echo "attempt $attempt hit HTTP 429, retrying"; sleep 60; continue; fi
  break
done
cd "$TOP"
echo "gradle exit: $status"
find . -path '*test-results*' -name 'TEST-com.margelo.nitro.renderer.AriaHiddenFalseProbeTest.xml' -exec cp {} "$EV/" \; 2>/dev/null
for f in "$EV"/TEST-*.xml; do [ -f "$f" ] && grep -hE '<testsuite |<testcase|<failure|PROBE' "$f" | cut -c1-300; done
grep -E '^e: |FAILED|BUILD|What went wrong|Received status' "$EV/gradle.log" | head -n 20
exit $status