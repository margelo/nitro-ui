mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.navigation.ClosingScreenTest' > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd ../../..
for f in $(find . -path '*test-results*' -name 'TEST-*ClosingScreenTest*.xml' 2>/dev/null); do cp "$f" "$EVIDENCE_DIR/"; done
tail -n 40 "$EVIDENCE_DIR/gradle.log"
for f in "$EVIDENCE_DIR"/TEST-*.xml; do [ -f "$f" ] && grep -E '<testsuite|<testcase|<failure' "$f" | cut -c1-400; done
exit $status