import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'

const evidence = process.env.EVIDENCE_DIR ?? 'evidence'
mkdirSync(evidence, { recursive: true })
const launch = readFileSync('scripts/performance/launch.ts', 'utf8')
const suite = readFileSync('scripts/performance/scenarios/suite.ts', 'utf8')

const lStart = launch.indexOf('const measuredScenarioNames = [')
const lEnd = launch.indexOf('] as const', lStart)
if (lStart < 0 || lEnd < 0) throw new Error('measuredScenarioNames not found')
const hostOrder = [...launch.slice(lStart, lEnd).matchAll(/'([^']+)'/g)].map((m) => m[1])

const sStart = suite.indexOf('const measuredScenarios = [')
const sEnd = suite.indexOf('] as const', sStart)
if (sStart < 0 || sEnd < 0) throw new Error('measuredScenarios not found')
// viewSize is off by default in CI (NITRO_BENCHMARK_VIEW_SIZE unset), so suite.ts skips view-size.
const appOrder = [...suite.slice(sStart, sEnd).matchAll(/^\s*\['([^']+)'/gm)].map((m) => m[1]).filter((n) => n !== 'view-size')

writeFileSync(`${evidence}/orders.json`, JSON.stringify({ hostOrder, appOrder }, null, 2))
console.log('HOST measuredScenarioNames:', hostOrder.join(','))
console.log('APP measuredScenarios order:', appOrder.join(','))

// Replay the host's gate: beginScenario(name) and the haptics pre-requests require scenarioNames[nextScenario] === name.
let next = 0
let failure: string | undefined
for (const name of appOrder) {
  if (name === 'haptics' && hostOrder[next] !== 'haptics') {
    failure = `/haptics-history rejected: host expects '${hostOrder[next]}' at index ${next} while app runs 'haptics'`
    break
  }
  if (hostOrder[next] !== name) {
    failure = `beginScenario rejected: host expects '${hostOrder[next]}' at index ${next}, app posted '${name}'`
    break
  }
  next++
}
console.log('ORDERS_EQUAL:', JSON.stringify(hostOrder) === JSON.stringify(appOrder))
console.log('GATE_RESULT:', failure ?? 'all measured scenarios accepted')
