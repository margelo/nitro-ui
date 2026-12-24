import { test, expect } from 'bun:test'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'

const evidence = process.env.EVIDENCE_DIR ?? 'evidence'
mkdirSync(evidence, { recursive: true })

function orders() {
  const launch = readFileSync('scripts/performance/launch.ts', 'utf8')
  const suite = readFileSync('scripts/performance/scenarios/suite.ts', 'utf8')
  const lStart = launch.indexOf('const measuredScenarioNames = [')
  const lEnd = launch.indexOf('] as const', lStart)
  if (lStart < 0 || lEnd < 0) throw new Error('measuredScenarioNames not found')
  const hostOrder = [...launch.slice(lStart, lEnd).matchAll(/'([^']+)'/g)].map((m) => m[1])
  const sStart = suite.indexOf('const measuredScenarios = [')
  const sEnd = suite.indexOf('] as const', sStart)
  if (sStart < 0 || sEnd < 0) throw new Error('measuredScenarios not found')
  // CI leaves NITRO_BENCHMARK_VIEW_SIZE unset: the host omits view-size and registerSuite skips it.
  const appOrder = [...suite.slice(sStart, sEnd).matchAll(/^\s*\['([^']+)'/gm)].map((m) => m[1]).filter((n) => n !== 'view-size')
  return { hostOrder, appOrder }
}

test('host accepts every measured scenario request in app order', () => {
  const { hostOrder, appOrder } = orders()
  writeFileSync(`${evidence}/orders.json`, JSON.stringify({ hostOrder, appOrder }, null, 2))
  console.log('HOST measuredScenarioNames:', hostOrder.join(','))
  console.log('APP measuredScenarios order:', appOrder.join(','))
  expect(appOrder.length).toBeGreaterThan(5)
  let next = 0
  let failure = 'none'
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
  console.log('GATE_RESULT:', failure)
  expect(failure).toBe('none')
  expect(appOrder).toEqual(hostOrder)
})
