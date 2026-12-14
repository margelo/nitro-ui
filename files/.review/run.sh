#!/usr/bin/env bash
set +e
ROOT=$(pwd)
E="${EVIDENCE_DIR:-$ROOT/.review-evidence}"
mkdir -p "$E"
E=$(cd "$E" && pwd)
echo "java: $(java -version 2>&1 | head -n1)"
cd "$ROOT/apps/example/android" || { echo 'no apps/example/android'; exit 2; }
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.PanGestureRecognizerTest' --console=plain > "$E/gradle.log" 2>&1
code=$?
cd "$ROOT"
echo "gradle exit=$code"
find "$ROOT" -path '*/node_modules' -prune -o -name 'TEST-com.margelo.nitro.renderer.PanGestureRecognizerTest.xml' -print 2>/dev/null | while read -r f; do cp "$f" "$E/"; done
if ls "$E"/TEST-*.xml >/dev/null 2>&1; then
  python3 -I "$ROOT/.review/summarize.py" "$E"/TEST-*.xml
else
  echo 'NO TEST XML; gradle errors:'
  grep -nE '^e: |error:|FAILURE|What went wrong|Could not|> ' "$E/gradle.log" | head -n 40
  echo '--- tail ---'
  tail -n 40 "$E/gradle.log"
fi
exit $code
