mkdir -p "$EVIDENCE_DIR"
cd packages/bundler
bun test tests/devServer.test.ts --timeout 30000 --reporter=junit --reporter-outfile="$EVIDENCE_DIR/devServer.xml" > "$EVIDENCE_DIR/devServer.log" 2>&1
status=$?
tail -n 40 "$EVIDENCE_DIR/devServer.log"
echo "exit=$status"
exit $status