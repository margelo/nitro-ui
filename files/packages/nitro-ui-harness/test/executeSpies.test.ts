import { expect, test } from 'bun:test'
import type { SuiteNode, TestNode } from '../src/collect'
import { execute } from '../src/execute'
import { isMock, restoreAllMocks, spyOn } from '../src/mock'

function suite(name: string): SuiteNode {
  return { kind: 'suite', name: name, mode: 'run', children: [], beforeAll: [], afterAll: [], beforeEach: [], afterEach: [] }
}

test('beforeEach spy plus a test spy is undone before the next test, through execute', async () => {
  const greet = () => 'original'
  const target = { greet: greet }
  const root = suite('')
  const group = suite('group')
  root.children.push(group)
  group.beforeEach.push(() => { spyOn(target, 'greet').mockReturnValue('each') })
  let seenAfterFirst: unknown = 'unset'
  const t1: TestNode = { kind: 'test', name: 'spies again', mode: 'run', timeout: undefined, fn: () => { spyOn(target, 'greet').mockReturnValue('test') } }
  const t2: TestNode = { kind: 'test', name: 'checks', mode: 'run', timeout: undefined, fn: () => { seenAfterFirst = target.greet } }
  group.children.push(t1, t2)
  let afterAllSawOriginal: boolean | undefined
  group.afterAll.push(() => { afterAllSawOriginal = target.greet === greet && isMock(target.greet) === false })
  const results: string[] = []
  const fileErrors = await execute(root, {
    testNamePattern: undefined,
    testTimeout: 1000,
    onTestStart: async () => {},
    onTestResult: async (path, status, _d, errors) => { results.push(`${path.join(' > ')}: ${status}${errors.length ? ' ' + errors.map((e) => e.message).join('; ') : ''}`) },
    afterEachTest: async () => { restoreAllMocks() },
    takeUncaughtErrors: () => [],
  })
  console.log('results', JSON.stringify(results), 'fileErrors', fileErrors.length)
  expect(results).toEqual(['group > spies again: passed', 'group > checks: passed'])
  // During t2, the beforeEach spy from t2 is installed; t1's leftovers must be gone after the final restore.
  expect(afterAllSawOriginal).toBe(true)
  expect(target.greet).toBe(greet)
})
