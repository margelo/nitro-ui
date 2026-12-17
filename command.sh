mkdir -p "$EVIDENCE_DIR"
set +e
(cd packages/nitro-ota && bun test > "$EVIDENCE_DIR/ota-test.log" 2>&1); echo "nitro-ota bun test exit=$?"
grep -E '^\s*(✓|✗|\(pass\)|\(fail\))|pass$|fail$| pass| fail|error:' "$EVIDENCE_DIR/ota-test.log" | tail -40
bash packages/nitro-ui-runtime/tests/storage/run.sh > "$EVIDENCE_DIR/storage.log" 2>&1; echo "BundleStorage run.sh exit=$?"; tail -5 "$EVIDENCE_DIR/storage.log"
QC=$(find node_modules packages/nitro-ota/node_modules -maxdepth 2 -type d -name react-native-quick-crypto 2>/dev/null | head -1)
echo "quick-crypto dir: $QC"; cat "$QC/package.json" 2>/dev/null | grep '"version"'
grep -rn --include=*.ts --include=*.d.ts -E 'verifySync|class Ed\b|export .*\bEd\b' "$QC/src" "$QC/lib" 2>/dev/null | grep -v node_modules/.*/node_modules | head -20 | tee "$EVIDENCE_DIR/quickcrypto-ed.txt"
F=$(grep -rln --include=*.ts -E 'verifySync' "$QC/src" 2>/dev/null | head -1); [ -n "$F" ] && grep -n -A12 'verifySync' "$F" | head -40