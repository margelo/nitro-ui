mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.navigation.TabBarColorsTest' --console=plain > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd ../../..
find / -name 'TEST-com.margelo.nitro.navigation.TabBarColorsTest.xml' -path '*test-results*' 2>/dev/null | head -1 | xargs -r -I{} cp {} "$EVIDENCE_DIR/"
xml="$EVIDENCE_DIR/TEST-com.margelo.nitro.navigation.TabBarColorsTest.xml"
if [ -f "$xml" ]; then grep -E '<testsuite|<testcase|<failure|Default M3' "$xml" | cut -c1-400; else echo 'No test XML found'; fi
grep -E 'FAILED|BUILD|tests completed|error:|e: ' "$EVIDENCE_DIR/gradle.log" | head -30
echo "gradle exit: $status"
exit $status