export PATH=/tmp/toolsvenv/bin:$PATH
mkdir -p "$EVIDENCE_DIR"
if command -v clang >/dev/null; then export CC=clang CXX=clang++; fi
export CMAKE_BUILD_PARALLEL_LEVEL=$(nproc)
B=packages/nitro-hermes/.build/hermes-cmake
O=packages/nitro-hermes/.build/out
if ! bun nitro-test/build.ts "$B" "$O" > "$EVIDENCE_DIR/build.log" 2>&1; then echo 'BUILD FAILED'; grep -iE 'error|fatal' "$EVIDENCE_DIR/build.log" | head -20; tail -20 "$EVIDENCE_DIR/build.log"; exit 2; fi
echo 'compilers built'
if [ -f "$B/LiteralBufferBuilder.cpp" ]; then echo "patched copy present; uniqueCount refs: $(grep -c uniqueCount "$B/LiteralBufferBuilder.cpp")"; else echo 'no patched copy in build dir'; fi
echo "submodule status: [$(git -C packages/nitro-hermes/hermes status --porcelain --untracked-files=no)]"
cmake --build "$B" --target hermes --parallel $(nproc) > "$EVIDENCE_DIR/vm-build.log" 2>&1 || echo 'VM BUILD FAILED'
bash nitro-test/delta-cases.sh "$O/hermesc" "$B/bin/hermes" "$EVIDENCE_DIR/cases"
rc=$?
if [ -f packages/nitro-hermes/Tests/delta-bytecode.sh ]; then mkdir -p "$EVIDENCE_DIR/pr"; bash packages/nitro-hermes/Tests/delta-bytecode.sh "$O/hermesc" "$EVIDENCE_DIR/pr" > "$EVIDENCE_DIR/pr.log" 2>&1; echo "PR delta-bytecode.sh rc=$?"; fi
exit $rc