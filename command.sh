set +e +o pipefail
exec 2>&1
EV="${EVIDENCE_DIR:-$PWD/evidence}"
case "$EV" in /*) ;; *) EV="$PWD/$EV";; esac
mkdir -p "$EV"
TOP="$PWD"
ls apps/example/.nitro/android/ 2>&1 | head -n 5
cat apps/example/.nitro/android/paths.properties 2>&1 | head -n 10
cd apps/example/android || { echo 'cd failed'; exit 2; }
status=0
./gradlew --no-daemon --console=plain :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.AriaHiddenProbeTest' --tests 'com.margelo.nitro.renderer.AccessibilityTest' > "$EV/gradle.log" 2>&1 || status=$?
cd "$TOP"
echo "gradle exit: $status"
find . -path '*test-results*' -name 'TEST-com.margelo.nitro.renderer.A*.xml' -exec cp {} "$EV/" \; 2>/dev/null
for f in "$EV"/TEST-*.xml; do [ -f "$f" ] && grep -hE '<testsuite |<testcase|<failure|PROBE' "$f" | cut -c1-300; done
grep -E '^e: |FAILED|BUILD|What went wrong|Could not|not found' "$EV/gradle.log" | head -n 25
echo '--- gradle log tail ---'
tail -n 30 "$EV/gradle.log"
exit $status