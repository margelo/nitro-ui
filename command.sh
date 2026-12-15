status=0
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.BoxShadowRenderer*' --console=plain > "$EVIDENCE_DIR/gradle.log" 2>&1 || status=$?
cd ../../..
mkdir -p "$EVIDENCE_DIR/xml"
find . -path ./node_modules -prune -o -name 'TEST-com.margelo.nitro.renderer.BoxShadowRenderer*.xml' -print 2>/dev/null | while read -r f; do cp "$f" "$EVIDENCE_DIR/xml/"; done
for f in "$EVIDENCE_DIR"/xml/*.xml; do [ -f "$f" ] || continue; grep -o '<testsuite [^>]*' "$f" | head -1; grep -oE '<testcase name="[^"]*"|<failure message="[^"]{0,200}' "$f"; done
grep -E 'BUILD (SUCCESSFUL|FAILED)|FAILED$|tests completed|error:|e: ' "$EVIDENCE_DIR/gradle.log" | head -40
echo "gradle exit $status"
exit $status