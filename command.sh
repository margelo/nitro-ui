mkdir -p "$EVIDENCE_DIR"
cd packages/bundler
bun test tests/manifestProbe.test.ts --timeout 30000 --reporter=junit --reporter-outfile="$EVIDENCE_DIR/manifestProbe.xml" > "$EVIDENCE_DIR/manifestProbe.log" 2>&1
status=$?
grep -E 'PROBE|\(pass\)|\(fail\)|expect\(|Expected|Received|pass$|fail$' "$EVIDENCE_DIR/manifestProbe.log" | head -n 60
tail -n 6 "$EVIDENCE_DIR/manifestProbe.log"
echo "exit=$status"
exit $status