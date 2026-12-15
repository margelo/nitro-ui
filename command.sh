mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.navigation.TabBarColorsTest' > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd ../../..
find . -name 'TEST-*TabBarColorsTest*.xml' -not -path './node_modules/*' -exec cp {} "$EVIDENCE_DIR/" \;
for f in "$EVIDENCE_DIR"/TEST-*.xml; do [ -f "$f" ] && grep -oE '<testsuite [^>]*>|<testcase [^>]*>|<failure message="[^"]{0,400}|TABCOLORS[^<]*' "$f"; done
grep -E 'FAILED|BUILD|error:|e: ' "$EVIDENCE_DIR/gradle.log" | head -40
echo "gradle exit: $status"
exit $status