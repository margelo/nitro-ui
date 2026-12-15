#!/usr/bin/env bash
set -u
mkdir -p "$EVIDENCE_DIR"
root=$(pwd)
echo "bun $(bun --version); $(clang --version | head -n1); nproc=$(nproc)"
cd "$root/packages/nitro-ffigen"
fails=0
for i in 1 2 3 4 5 6 7 8; do
  start=$(date +%s.%N)
  bun run test > "$EVIDENCE_DIR/ffigen-run-$i.log" 2>&1
  rc=$?
  end=$(date +%s.%N)
  summary=$(grep -E 'Ran [0-9]+ tests' "$EVIDENCE_DIR/ffigen-run-$i.log" | head -n1)
  echo "run $i exit=$rc wall=$(echo "$end - $start" | bc) :: $summary"
  if [ $rc -ne 0 ]; then
    fails=$((fails+1))
    grep -nE '^\(fail\)' "$EVIDENCE_DIR/ffigen-run-$i.log" | head -n 5
    grep -n -A8 'Clang could not parse' "$EVIDENCE_DIR/ffigen-run-$i.log" | head -n 20
    grep -n -B2 -A6 'timed out' "$EVIDENCE_DIR/ffigen-run-$i.log" | head -n 15
  fi
done
# Also time the first test in isolation and each clang AST dump directly
cd "$root/packages/nitro-ffigen/test/fixtures"
echo '#include <library.h>' > /tmp/ffi-input.c
/usr/bin/time -f 'clang ast-dump wall=%es rss=%MKB' clang -x c -std=c11 -I . -DTEST_FEATURE -fshort-enums -Xclang -ast-dump=json -fsyntax-only /tmp/ffi-input.c > /dev/null 2> "$EVIDENCE_DIR/clang-direct.err"; echo "clang direct exit=$?"; tail -n 3 "$EVIDENCE_DIR/clang-direct.err"
echo "SUMMARY fails=$fails/8"
[ $fails -eq 0 ]
