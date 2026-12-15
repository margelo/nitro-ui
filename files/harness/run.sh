#!/usr/bin/env bash
set -u
cd "$(dirname "$0")"
mkdir -p "$EVIDENCE_DIR"
../apps/example/android/gradlew --no-daemon --console=plain testDebugUnitTest > "$EVIDENCE_DIR/gradle-test.log" 2>&1
rc=$?
grep -E "(PASSED|FAILED|BUILD|error:|e: |calls=|Exception)" "$EVIDENCE_DIR/gradle-test.log" | head -n 60
cp -r build/test-results "$EVIDENCE_DIR/" 2>/dev/null || true
for f in build/test-results/testDebugUnitTest/*.xml; do
  [ -f "$f" ] || continue
  python3 -I - "$f" <<'PY'
import sys, xml.etree.ElementTree as ET
root = ET.parse(sys.argv[1]).getroot()
print(f"suite tests={root.get('tests')} failures={root.get('failures')} errors={root.get('errors')}")
for tc in root.iter('testcase'):
    bad = tc.find('failure') if tc.find('failure') is not None else tc.find('error')
    status = 'FAIL' if bad is not None else 'PASS'
    msg = (bad.get('message') or '')[:200] if bad is not None else ''
    print(f"{status} {tc.get('name')} {msg}")
PY
done
exit $rc
