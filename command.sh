ROOT=$(pwd)
mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --console=plain \
  --tests 'com.margelo.nitroui.runtime.OTABootCoordinatorTest' \
  --tests 'com.margelo.nitroui.runtime.OTAFallbackEdgeTest' \
  --tests 'com.margelo.nitroui.runtime.UncaughtErrorReporterTest' \
  --tests 'com.margelo.nitro.renderer.OTAAssetProviderTest' \
  --tests 'com.margelo.nitro.renderer.LabelFontTest' > "$EVIDENCE_DIR/gradle.log" 2>&1
rc=$?
cd "$ROOT"
find "$ROOT" -path '*test-results/testDebugUnitTest/TEST-*.xml' -exec cp {} "$EVIDENCE_DIR/" \; 2>/dev/null
for f in "$EVIDENCE_DIR"/TEST-*.xml; do [ -f "$f" ] && grep -o '<testsuite [^>]*' "$f" | sed -E 's/.*name="([^"]*)".*tests="([0-9]+)".*failures="([0-9]+)".*errors="([0-9]+)".*/\1 tests=\2 failures=\3 errors=\4/'; done
grep -h -A3 '<failure' "$EVIDENCE_DIR"/TEST-*.xml 2>/dev/null | head -40
grep -E '^e: |FAILED|BUILD (SUCCESSFUL|FAILED)|What went wrong' -A2 "$EVIDENCE_DIR/gradle.log" | head -40
echo "gradle exit=$rc"
exit $rc