set -o pipefail
ls apps/example/src/performance/scenarios/imperativeScroll.tsx
grep -n "imperative" apps/example/src/performance/scenarios/suite.ts
cd apps/example && bun run typecheck > "$EVIDENCE_DIR/typecheck.log" 2>&1; status=$?
echo "typecheck exit=$status"
grep -n "imperativeScroll\|error TS" "$EVIDENCE_DIR/typecheck.log" | head -40
tail -5 "$EVIDENCE_DIR/typecheck.log"
exit $status