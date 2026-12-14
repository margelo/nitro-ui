ROOT=$(pwd)
cd apps/example/android
set +e
status=1
REFRESH=""
for attempt in 1 2 3 4 5; do
  if [ "$attempt" -ge 3 ]; then rm -f "${GRADLE_USER_HOME:-$HOME/.gradle}/init.d/maven-central-mirror.init.gradle"; echo "attempt $attempt: without mirror"; fi
  ./gradlew $REFRESH :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.GesturesInScrollViewTest' --tests 'com.margelo.nitro.renderer.ScrollViewTest' --console=plain > "$EVIDENCE_DIR/gradle-$attempt.log" 2>&1
  status=$?
  cp "$EVIDENCE_DIR/gradle-$attempt.log" "$EVIDENCE_DIR/gradle.log"
  if [ "$status" -eq 0 ]; then break; fi
  if grep -qE 'Could not resolve|Could not GET|Could not HEAD|Could not download|Read timed out|Connection reset' "$EVIDENCE_DIR/gradle.log" && ! grep -q 'There were failing tests' "$EVIDENCE_DIR/gradle.log"; then
    echo "attempt $attempt: dependency resolution failed, retrying with --refresh-dependencies"
    grep -m4 -E 'Could not (GET|HEAD|download)|status code|timed out|reset|refused|PKIX|Unknown host' "$EVIDENCE_DIR/gradle.log" | cut -c1-220
    REFRESH="--refresh-dependencies"
    sleep $((attempt * 30))
    continue
  fi
  break
done
set -e
echo "gradle exit: $status"
cd "$ROOT"
find . -path ./node_modules -prune -o -name 'TEST-com.margelo.nitro.renderer.*.xml' -print | while read -r f; do
  cp "$f" "$EVIDENCE_DIR/"
  echo "== $(basename "$f")"
  grep -o '<testsuite [^>]*>' "$f" | grep -oE '(tests|failures|errors|skipped)="[0-9]+"' | tr '\n' ' '; echo
  python3 - "$f" <<'EOF'
import sys, xml.etree.ElementTree as ET
for tc in ET.parse(sys.argv[1]).getroot().iter('testcase'):
    bad = tc.find('failure') if tc.find('failure') is not None else tc.find('error')
    if bad is None:
        print('PASS', tc.get('name'))
    else:
        print('FAIL', tc.get('name'), '::', (bad.get('message') or '')[:300])
EOF
done
if [ "$status" -ne 0 ]; then grep -E 'FAILED|error:|e: |What went wrong' -A3 "$EVIDENCE_DIR/gradle.log" | head -40; fi
exit $status