#!/usr/bin/env bash
set +e
ROOT=$(pwd)
E="${EVIDENCE_DIR:-$ROOT/.review-evidence}"
mkdir -p "$E"
E=$(cd "$E" && pwd)
echo "java: $(java -version 2>&1 | head -n1)"
cd "$ROOT/apps/example/android" || { echo 'no apps/example/android'; exit 2; }
code=1
for attempt in 1 2 3 4; do
  ./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.PanGestureRecognizerTest' --console=plain > "$E/gradle-$attempt.log" 2>&1
  code=$?
  cp "$E/gradle-$attempt.log" "$E/gradle.log"
  echo "attempt $attempt gradle exit=$code"
  if [ $code -eq 0 ]; then break; fi
  if grep -qE 'status code 429|Could not GET|Could not resolve all|Read timed out|Connection reset' "$E/gradle-$attempt.log"; then
    echo 'dependency download failed (network); retrying after backoff'
    sleep $((attempt * 45))
  else
    break
  fi
done
cd "$ROOT"
echo "gradle exit=$code"
find "$ROOT" -path '*/node_modules' -prune -o -name 'TEST-com.margelo.nitro.renderer.PanGestureRecognizerTest.xml' -print 2>/dev/null | while read -r f; do cp "$f" "$E/"; done
if ls "$E"/TEST-*.xml >/dev/null 2>&1; then
  python3 -I "$ROOT/.review/summarize.py" "$E"/TEST-*.xml
else
  echo 'NO TEST XML; gradle errors:'
  grep -nE '^e: |error:|FAILURE|What went wrong|Could not|> ' "$E/gradle.log" | head -n 40
  echo '--- tail ---'
  tail -n 30 "$E/gradle.log"
fi
exit $code
