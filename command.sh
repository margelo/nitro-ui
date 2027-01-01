status=0
(cd apps/example/android && ./gradlew -I ../../../scripts/android/maven-central-mirror.init.gradle --console plain :runtime:testDebugUnitTest --tests 'com.margelo.nitro.navigation.TabBarTransitionTest') > "$EVIDENCE_DIR/gradle.log" 2>&1 || status=$?
tail -35 "$EVIDENCE_DIR/gradle.log"
report=apps/example/.nitro/android/runtime-build/test-results/testDebugUnitTest/TEST-com.margelo.nitro.navigation.TabBarTransitionTest.xml
if test -f "$report"; then cp "$report" "$EVIDENCE_DIR/tabs.xml"; grep -E 'testsuite |testcase |skipped|failure message|at com.margelo.nitro.navigation.HybridNavigationTabs|at com.google.android.material.navigation.NavigationBarMenu|append [567],|Active destination|Restored native' "$report"; fi
exit "$status"