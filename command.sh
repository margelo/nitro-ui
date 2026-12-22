mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
timeout 1500 ./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.TextInputThemeReviewTest' > "$EVIDENCE_DIR/gradle.log" 2>&1; status=$?
f=../.nitro/android/runtime-build/test-results/testDebugUnitTest/TEST-com.margelo.nitro.renderer.TextInputThemeReviewTest.xml
if [ -f "$f" ]; then
  cp "$f" "$EVIDENCE_DIR/"
  grep -E '<testsuite|<testcase|<failure' "$f" | sed 's/^ *//' | cut -c1-260
  grep -o 'REVIEW[^<]*' "$f"
else
  echo "no result xml"; grep -E 'FAILED|error:|e: ' "$EVIDENCE_DIR/gradle.log" | head -n 20
fi
echo "gradle exit=$status"
exit $status