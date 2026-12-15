exec 2>&1
EV="${EVIDENCE_DIR:-$PWD/evidence}"
case "$EV" in /*) ;; *) EV="$PWD/$EV";; esac
mkdir -p "$EV"
echo "evidence dir: $EV"
cd apps/example/android || { echo 'cd failed'; exit 2; }
./gradlew --no-daemon :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.AriaHiddenProbeTest' --tests 'com.margelo.nitro.renderer.AccessibilityTest' > "$EV/gradle.log" 2>&1
status=$?
cd ../../..
echo "gradle exit: $status"
find . -path '*test-results*' -name 'TEST-com.margelo.nitro.renderer.A*.xml' -exec cp {} "$EV/" \; 2>/dev/null
grep -hE '<testsuite |<testcase|<failure|PROBE' "$EV"/TEST-*.xml 2>/dev/null | cut -c1-300
grep -E '^e: |FAILED|BUILD|What went wrong' "$EV/gradle.log" | head -n 20
tail -n 15 "$EV/gradle.log"
exit $status