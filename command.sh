set +e
EVIDENCE_DIR="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$EVIDENCE_DIR"
root="$PWD"
status=0
(cd apps/example/android && ./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.navigation.TabBarColorsTest' --console=plain) > "$EVIDENCE_DIR/gradle.log" 2>&1 || status=$?
xml=$(find "$root/apps" "$root/packages" -name 'TEST-com.margelo.nitro.navigation.TabBarColorsTest.xml' 2>/dev/null | head -1)
if [ -n "$xml" ]; then cp "$xml" "$EVIDENCE_DIR/"; grep -E '<testsuite|<testcase|<failure|Default M3' "$xml" | cut -c1-400; else echo 'No test XML found'; fi
echo '--- gradle summary ---'
grep -E 'FAILED|BUILD (SUCCESSFUL|FAILED)|tests completed|^e: |error:' "$EVIDENCE_DIR/gradle.log" | head -30
if [ "$status" != 0 ] && [ -z "$xml" ]; then echo '--- gradle log tail ---'; tail -40 "$EVIDENCE_DIR/gradle.log"; fi
echo "gradle exit: $status"
exit $status