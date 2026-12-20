ROOT=$PWD; E="${EVIDENCE_DIR:-$ROOT/.review-evidence}"; mkdir -p "$E"
if [ ! -f packages/nitro-ui-renderer/android/src/main/java/com/margelo/nitro/renderer/StartupViews.kt ]; then echo 'base: no StartupViews, nothing to test'; exit 0; fi
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.navigation.StartupTabBarTest' --tests 'com.margelo.nitro.renderer.StartupViewsTest' > "$E/gradle.log" 2>&1; rc=$?
cd "$ROOT"
find . -path '*test-results/testDebugUnitTest*' \( -name '*StartupTabBarTest*.xml' -o -name '*StartupViewsTest*.xml' \) -exec cp {} "$E/" \; 2>/dev/null
echo "gradle exit=$rc"
grep -h 'PROBE\|Could not make' "$E"/*.xml 2>/dev/null | head -n 20
grep -h -o '<testsuite [^>]*>' "$E"/*.xml 2>/dev/null
grep -h -A3 '<failure' "$E"/*.xml 2>/dev/null | head -n 20
grep -E 'FAILED|BUILD|error:|e: ' "$E/gradle.log" | head -n 20
exit $rc