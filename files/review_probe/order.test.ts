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
  // CI leaves NITRO_BENCHMARK_VIEW_SIZE unset, so ...sizeScenarios is empty.
  const hostOrder = [...launch.slice(lStart, lEnd).matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((n) => n !== 'view-size')
  const sStart = suite.indexOf('const measuredScenarios = [')
  const sEnd = suite.indexOf('] as const', sStart)
  if (sStart < 0 || sEnd < 0) throw new Error('measuredScenarios not found')
  // registerSuite skips view-size when viewSize is false.
  const appOrder = [...suite.slice(sStart, sEnd).matchAll(/^\s*\['([^']+)'/gm)].map((m) => m[1]).filter((n) => n !== 'view-size')
  return { hostOrder, appOrder }
}

// Replays launch.ts: '/haptics-history' and '/verify-haptics' require scenarioNames[nextScenario] === 'haptics';
// '/scenario' calls beginScenario(name), which requires scenarioNames[nextScenario] === name and then increments.
function replay(hostOrder: string[], appOrder: string[]) {
  let next = 0
  for (const name of appOrder) {
    if (name === 'haptics') {
      if (hostOrder[next] !== 'haptics') return `/haptics-history rejected: host expects '${hostOrder[next]}' at index ${next} while app runs 'haptics'`
      if (hostOrder[next] !== 'haptics') return `/verify-haptics rejected at index ${next}`
    }
    if (hostOrder[next] !== name) return `/scenario beginScenario rejected: host expects '${hostOrder[next]}' at index ${next}, app posted '${name}'`
    next++
  }
  return 'none'
}

test('host accepts every measured scenario request in app order', () => {
  const { hostOrder, appOrder } = orders()
  const gate = replay(hostOrder, appOrder)
  const result = {
    hostOrder, appOrder, gate,
    sameMembers: [...hostOrder].sort().join(',') === [...appOrder].sort().join(','),
    sameOrder: hostOrder.join(',') === appOrder.join(','),
  }
  writeFileSync(`${evidence}/orders.json`, JSON.stringify(result, null, 2))
  writeFileSync('review_probe/summary.txt', [
    `OBSERVED host measuredScenarioNames: ${hostOrder.join(',')}`,
    `OBSERVED app registerSuite order: ${appOrder.join(',')}`,
    `OBSERVED gate replay: ${gate}`,
    `ASSERT same scenario set: ${result.sameMembers ? 'PASS' : 'FAIL'}`,
    `ASSERT host gate accepts every request in app order: ${gate === 'none' ? 'PASS' : 'FAIL'}`,
    `ASSERT host order equals app order: ${result.sameOrder ? 'PASS' : 'FAIL'}`,
  ].join('\n') + '\n')
  expect(appOrder.length).toBeGreaterThan(5)
  expect(result.sameMembers).toBe(true)
  expect(gate).toBe('none')
  expect(appOrder).toEqual(hostOrder)
})
