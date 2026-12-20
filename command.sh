set +e
ROOT=$PWD
E="${EVIDENCE_DIR:-$ROOT/.review-evidence}"
mkdir -p "$E" 2>/dev/null || E="$ROOT/.review-evidence"; mkdir -p "$E"
if [ ! -f packages/nitro-ui-renderer/android/src/main/java/com/margelo/nitro/renderer/StartupViews.kt ]; then echo 'base: no StartupViews, nothing to test'; exit 0; fi
cd apps/example/android || { echo 'cd failed'; exit 2; }
./gradlew --no-daemon :runtime:testDebugUnitTest --tests 'com.margelo.nitro.navigation.StartupTabBarTest' --tests 'com.margelo.nitro.renderer.StartupViewsTest' > "$E/gradle.log" 2>&1
rc=$?
cd "$ROOT"
echo "gradle exit=$rc"
find . -path '*test-results/testDebugUnitTest*' \( -name '*StartupTabBarTest*.xml' -o -name '*StartupViewsTest*.xml' \) -exec cp {} "$E/" \; 2>/dev/null
ls "$E"/*.xml 2>/dev/null || echo 'no test XML'
grep -h 'PROBE\|Could not make' "$E"/*.xml 2>/dev/null | head -n 20
grep -h -o '<testsuite [^>]*>' "$E"/*.xml 2>/dev/null
grep -h -A4 '<failure' "$E"/*.xml 2>/dev/null | head -n 24
if [ $rc -ne 0 ]; then echo '--- gradle errors ---'; grep -E 'FAILED|BUILD|error:|^e: |What went wrong|Exception' "$E/gradle.log" | head -n 30; echo '--- gradle tail ---'; tail -n 25 "$E/gradle.log"; fi
exit $rc