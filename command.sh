set +e +o pipefail
repo="$PWD"; E="${EVIDENCE_DIR:-/tmp/evidence}"; case "$E" in /*) ;; *) E="$repo/$E";; esac; mkdir -p "$E"
cd "$repo/apps/example/android" || exit 2
code=1
for attempt in 1 2 3; do
  ./gradlew --no-daemon :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.TextInputFocusTest' > "$E/gradle-$attempt.log" 2>&1
  code=$?
  if find "$repo" -path '*test-results/testDebugUnitTest/*TextInputFocusTest*.xml' | grep -q .; then break; fi
  echo "attempt $attempt: no test XML (exit $code)"; grep -m2 -E 'status code|What went wrong' "$E/gradle-$attempt.log"; sleep 60
done
cp "$E/gradle-$attempt.log" "$E/gradle.log"
cd "$repo"
echo "gradle exit: $code"
find "$repo" -path '*test-results/testDebugUnitTest/*TextInputFocusTest*.xml' -exec cp {} "$E/" \; 2>/dev/null
found=0
for f in "$E"/*.xml; do [ -f "$f" ] || continue; found=1; grep -oE '<testsuite [^>]*>|<testcase name="[^"]*"|<failure message="[^"]{0,300}' "$f"; grep -A3 '<failure' "$f" | grep -E 'AssertionError|at com.margelo' | head -n 20; done
if [ $found = 0 ]; then echo '--- errors ---'; grep -E '^e: |error:|FAILED|What went wrong|Exception' -A4 "$E/gradle.log" | head -n 60; echo '--- tail ---'; tail -n 30 "$E/gradle.log"; fi
exit $code