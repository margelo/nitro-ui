set -uo pipefail
EV="${EVIDENCE_DIR:-$PWD/.review-evidence}"
mkdir -p "$EV"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --continue > "$EV/gradle.log" 2>&1
status=$?
cd ../../..
find . -path '*test-results/testDebugUnitTest*' -name '*.xml' -not -path '*/node_modules/*' -exec cp {} "$EV/" \;
echo "gradle exit: $status"
for f in "$EV"/TEST-*.xml; do
  [ -e "$f" ] || continue
  python3 - "$f" <<'EOF'
import sys, xml.etree.ElementTree as ET
r = ET.parse(sys.argv[1]).getroot()
print(f"{r.get('name')}: tests={r.get('tests')} failures={r.get('failures')} errors={r.get('errors')} skipped={r.get('skipped')}")
for tc in r.iter('testcase'):
    for k in ('failure', 'error'):
        e = tc.find(k)
        if e is not None:
            print(f"  {k.upper()} {tc.get('name')}: {(e.get('message') or '')[:220]}")
EOF
done
if ! ls "$EV"/TEST-*.xml >/dev/null 2>&1; then grep -E 'error:|e: |FAILED|BUILD|What went wrong' -A3 "$EV/gradle.log" | head -60; fi
exit $status