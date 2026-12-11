set -e
bun install --frozen-lockfile --ignore-scripts > /tmp/install.log 2>&1 || (tail -30 /tmp/install.log; exit 1)
T=packages/nitro-ui-css/test
if [ -f scripts/performance/scenarios/styling.tsx ]; then
  sed -e "s#from 'nitro-ui-harness'#from './fake-harness'#" -e "s#from 'nitro-ui-css'#from '../src/index'#" scripts/performance/scenarios/styling.tsx > $T/styling-copy.tsx
  grep -n "^import\|} from '" $T/styling-copy.tsx | head -8
else
  echo 'styling.tsx absent on this revision'
fi
cp .functional/fake-harness.ts $T/fake-harness.ts
head -n 382 $T/nitro-ui-css.test.tsx > $T/styling-scenarios.test.tsx
cat .functional/append.tsx >> $T/styling-scenarios.test.tsx
sed -n '376,383p' $T/styling-scenarios.test.tsx