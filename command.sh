export PATH="$HOME/.bun/bin:$PATH"
mkdir -p "$EVIDENCE_DIR"
bun --version
cd packages/bundler
bun test test/imageSize.test.ts test/imageSizeEdge.test.ts > "$EVIDENCE_DIR/bundler-image-size.log" 2>&1
status=$?
grep -E '(\(pass\)|\(fail\)|error:|Expected|Received| pass$| fail$|Ran )' "$EVIDENCE_DIR/bundler-image-size.log" | head -80
exit $status