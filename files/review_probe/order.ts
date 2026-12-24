import { readFileSync } from 'node:fs'

const launch = readFileSync('scripts/performance/launch.ts', 'utf8')
const suite = readFileSync('scripts/performance/scenarios/suite.ts', 'utf8')
const lStart = launch.indexOf('const measuredScenarioNames = [')
const lEnd = launch.indexOf('] as const', lStart)
const hostOrder = lStart < 0 ? [] : [...launch.slice(lStart, lEnd).matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((n) => n !== 'view-size')
const sStart = suite.indexOf('const measuredScenarios = [')
const sEnd = suite.indexOf('] as const', sStart)
const appOrder = sStart < 0 ? [] : [...suite.slice(sStart, sEnd).matchAll(/^\s*\['([^']+)'/gm)].map((m) => m[1]).filter((n) => n !== 'view-size')

let next = 0
let gate = 'none'
for (const name of appOrder) {
  if (name === 'haptics' && hostOrder[next] !== 'haptics') { gate = `/haptics-history rejected: host expects '${hostOrder[next]}' at index ${next} while app runs 'haptics'`; break }
  if (hostOrder[next] !== name) { gate = `/scenario rejected: host expects '${hostOrder[next]}' at index ${next}, app posted '${name}'`; break }
  next++
}
const sameMembers = [...hostOrder].sort().join(',') === [...appOrder].sort().join(',')
const sameOrder = hostOrder.join(',') === appOrder.join(',')
console.log(`OBSERVED host measuredScenarioNames: ${hostOrder.join(',')}`)
console.log(`OBSERVED app registerSuite order: ${appOrder.join(',')}`)
console.log(`OBSERVED gate replay: ${gate}`)
console.log(`ASSERT parsed both lists: ${hostOrder.length > 5 && appOrder.length > 5 ? 'PASS' : 'FAIL'}`)
console.log(`ASSERT same scenario set: ${sameMembers ? 'PASS' : 'FAIL'}`)
console.log(`ASSERT host gate accepts every request in app order: ${gate === 'none' ? 'PASS' : 'FAIL'}`)
console.log(`ASSERT host order equals app order: ${sameOrder ? 'PASS' : 'FAIL'}`)
