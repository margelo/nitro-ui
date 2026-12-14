set +e
mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.WindowDeferredShowTest' --console=plain > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd ../../..
xml=$(find . -path '*test-results*' -name '*WindowDeferredShowTest*.xml' 2>/dev/null | head -1)
if [ -n "$xml" ]; then cp "$xml" "$EVIDENCE_DIR/"; grep -E '<testsuite |<testcase|<failure' "$xml" | cut -c1-400; else echo 'No test XML found'; fi
echo '--- compile errors / failures ---'
grep -E '^e: |What went wrong|FAILED|Exception|> Task .*FAILED' "$EVIDENCE_DIR/gradle.log" | head -n 30 | cut -c1-400
echo '--- gradle tail ---'
tail -n 20 "$EVIDENCE_DIR/gradle.log" | cut -c1-300
echo "gradle exit: $status"
exit $status