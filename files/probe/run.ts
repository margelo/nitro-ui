import { resetCollection, finishCollection, describe, it, afterEach, beforeEach } from '../packages/nitro-ui-harness/src/collect'
import { expect } from '../packages/nitro-ui-harness/src/expect'
import { execute } from '../packages/nitro-ui-harness/src/execute'

const root = resetCollection()
describe('hook asserts', () => {
  afterEach(() => { expect(true).toBe(true) })
  it('A assertions(2) body+hook', () => { expect.assertions(2); expect(1).toBe(1) })
  it('B hasAssertions only hook', () => { expect.hasAssertions() })
  it('C assertions(1) body+hook too many', () => { expect.assertions(1); expect(1).toBe(1) })
  it('D body throws with assertions(5)', () => { expect.assertions(5); throw new Error('body boom') })
})
describe('no hook', () => {
  it('G hasAssertions none', () => { expect.hasAssertions() })
  it('H assertions(1) ok', () => { expect.assertions(1); expect(1).toBe(1) })
})
describe('hook throws', () => {
  afterEach(() => { throw new Error('hook boom') })
  it('E assertions(3)', () => { expect.assertions(3); expect(1).toBe(1) })
})
describe('beforeEach throws', () => {
  beforeEach(() => { throw new Error('before boom') })
  it('F hasAssertions', () => { expect.hasAssertions() })
})
finishCollection()
const results: string[] = []
const fileErrors = await execute(root, {
  testNamePattern: undefined,
  testTimeout: 2000,
  onTestStart: async () => {},
  onTestResult: async (path, status, _d, errors) => { results.push(`${path.join(' > ')} => ${status} [${errors.map((e) => e.message.split('\n')[0]).join(' | ')}]`) },
  afterEachTest: async () => {},
  takeUncaughtErrors: () => [],
})
for (const r of results) console.log('RESULT', r)
console.log('FILE_ERRORS', fileErrors.length)
