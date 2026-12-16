mkdir -p "$EVIDENCE_DIR"; rc=0
(cd packages/nitro-ui-widgets && bun test ./test/links.test.ts) > "$EVIDENCE_DIR/widgets.log" 2>&1; r=$?; rc=$((rc|r)); echo "== widgets exit $r"; tail -30 "$EVIDENCE_DIR/widgets.log"
(cd packages/nitro-ui-cli && bun test ./test/urlScheme.test.ts) > "$EVIDENCE_DIR/cli.log" 2>&1; r=$?; rc=$((rc|r)); echo "== cli exit $r"; tail -30 "$EVIDENCE_DIR/cli.log"
(cd packages/nitro-links && bun test ./test/linking.test.ts) > "$EVIDENCE_DIR/links.log" 2>&1; r=$?; rc=$((rc|r)); echo "== links exit $r"; tail -30 "$EVIDENCE_DIR/links.log"
exit $rc