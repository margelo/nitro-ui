set -e
bun install --frozen-lockfile --ignore-scripts > /tmp/install.log 2>&1 || (tail -30 /tmp/install.log; exit 1)
ls -d node_modules/nitro-ui-harness node_modules/nitro-ui-css node_modules/nitro-ui-renderer || true
test -f scripts/performance/scenarios/styling.tsx || echo 'styling.tsx absent on this revision'
head -n 382 packages/nitro-ui-css/test/nitro-ui-css.test.tsx > packages/nitro-ui-css/test/styling-scenarios.test.tsx
cat .functional/append.tsx >> packages/nitro-ui-css/test/styling-scenarios.test.tsx
sed -n '376,383p' packages/nitro-ui-css/test/styling-scenarios.test.tsx