#!/usr/bin/env bash
set -u
mkdir -p "$EVIDENCE_DIR"
root=$(pwd)
echo "bun $(bun --version); nproc=$(nproc)"
echo "submodule status: $(git submodule status packages/nitro-hermes/hermes 2>&1 | head -c 120)"
bun run --filter nitro-hermes build > "$EVIDENCE_DIR/hermes-build.log" 2>&1
hb=$?
echo "hermes build exit=$hb"
tail -n 15 "$EVIDENCE_DIR/hermes-build.log"
ls -la packages/nitro-hermes/compilers/linux-x64/bin 2>&1 | head -n 6
bin=packages/nitro-hermes/compilers/linux-x64/bin/hermesc
if [ -x "$bin" ]; then "$bin" -version 2>&1 | head -n 3; fi
cd "$root/packages/bundler"
bun run test --reporter=junit --reporter-outfile="$EVIDENCE_DIR/bundler-junit.xml" > "$EVIDENCE_DIR/bundler-test.log" 2>&1
tr=$?
cd "$root/packages/bundler"
bun run test > "$EVIDENCE_DIR/bundler-test-plain.log" 2>&1
tr2=$?
echo "bundler test exit(junit)=$tr exit(plain)=$tr2"
grep -E '^\(fail\)' "$EVIDENCE_DIR/bundler-test-plain.log" | head -n 20
grep -nE 'error:|Error:' "$EVIDENCE_DIR/bundler-test-plain.log" | head -n 15
tail -n 8 "$EVIDENCE_DIR/bundler-test-plain.log"
[ $hb -eq 0 ] && [ $tr2 -eq 0 ]
