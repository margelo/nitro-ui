set -e
mkdir -p "$EVIDENCE_DIR"
F=packages/nitro-networking/src/RequestBody.ts
rm -rf /tmp/vwithout /tmp/vwith
mkdir -p /tmp/vwithout/packages/nitro-networking /tmp/vwith/packages/nitro-networking
cp -r packages/nitro-networking/src /tmp/vwithout/packages/nitro-networking/src
cp -r packages/nitro-networking/src /tmp/vwith/packages/nitro-networking/src
bun review/variants.ts $F /tmp/vwithout/$F /tmp/vwith/$F | tee "$EVIDENCE_DIR/variants.txt"
cp /tmp/vwith/$F $F
bun review/equivalence.ts /tmp/vwithout/$F /tmp/vwith/$F | tee "$EVIDENCE_DIR/equivalence.txt"
export CC=clang CXX=clang++
bun scripts/performance/js/run.ts --base /tmp/vwithout --shermes /tmp/hermes-host/bin/shermes --full --rounds 20 > "$EVIDENCE_DIR/compare.txt" 2>&1 || echo COMPARE_EXIT=$?
bun scripts/performance/js/run.ts --base /tmp/vwith --shermes /tmp/hermes-host/bin/shermes --full --rounds 20 > "$EVIDENCE_DIR/aa.txt" 2>&1 || echo AA_EXIT=$?
echo '== WITHOUT(base) vs WITH(head) =='
grep -E '^\|' "$EVIDENCE_DIR/compare.txt" || tail -20 "$EVIDENCE_DIR/compare.txt"
echo '== A/A control WITH vs WITH =='
grep -E '^\|' "$EVIDENCE_DIR/aa.txt" || tail -20 "$EVIDENCE_DIR/aa.txt"
nproc; uname -m