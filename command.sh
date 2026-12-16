mkdir -p "$EVIDENCE_DIR"
CXX=$(command -v g++ || command -v clang++)
if [ ! -f packages/nitro-ui-layout/Sources/NitroLayout/NaturalSize.cpp ]; then echo 'NaturalSize.cpp is absent at this revision'; exit 2; fi
$CXX -std=c++20 -Wall -I packages/nitro-ui-layout/include packages/nitro-ui-layout/Sources/NitroLayout/NaturalSize.cpp naturalsize_test/test.cpp -o /tmp/naturalsize_test > "$EVIDENCE_DIR/compile.log" 2>&1 || { tail -20 "$EVIDENCE_DIR/compile.log"; exit 3; }
/tmp/naturalsize_test | tee "$EVIDENCE_DIR/naturalsize.log"
exit ${PIPESTATUS[0]}