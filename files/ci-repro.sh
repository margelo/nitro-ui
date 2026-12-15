#!/usr/bin/env bash
set -u
mkdir -p "$EVIDENCE_DIR"
root=$(pwd)
echo "bun $(bun --version); clang: $(command -v clang || echo missing); submodule: $(git submodule status packages/nitro-hermes/hermes 2>&1 | head -c 80)"

bun run --filter nitro-hermes build > "$EVIDENCE_DIR/hermes-build.log" 2>&1
h=$?
echo "hermes build exit=$h"; tail -n 15 "$EVIDENCE_DIR/hermes-build.log"
ls -l packages/nitro-hermes/compilers/linux-x64/bin 2>&1 | head

cd "$root/packages/bundler"
bun run test > "$EVIDENCE_DIR/bundler-test.log" 2>&1
b=$?
echo "bundler test exit=$b"; grep -E '^\(fail\)|^ *[0-9]+ (pass|fail)|Ran [0-9]+ tests|error:' "$EVIDENCE_DIR/bundler-test.log" | head -n 40

cd "$root/packages/nitro-ffigen"
bun run test > "$EVIDENCE_DIR/ffigen-test.log" 2>&1
f=$?
echo "ffigen test exit=$f"; grep -E '^\(fail\)|^ *[0-9]+ (pass|fail)|Ran [0-9]+ tests|error:' "$EVIDENCE_DIR/ffigen-test.log" | head -n 40

echo "SUMMARY hermes=$h bundler=$b ffigen=$f"
[ $h -eq 0 ] && [ $b -eq 0 ] && [ $f -eq 0 ]
