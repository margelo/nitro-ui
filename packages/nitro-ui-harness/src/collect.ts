/** A test body. Return a promise to make the test wait for it. */
export type TestFunction = () => unknown
/** A hook body. Return a promise to make the hook wait for it. */
export type HookFunction = () => unknown

export type Mode = 'run' | 'skip' | 'only' | 'todo'

export type TestNode = {
  kind: 'test'
  name: string
  fn: TestFunction | undefined
  mode: Mode
  timeout: number | undefined
}

export type SuiteNode = {
  kind: 'suite'
  name: string
  mode: Mode
  children: (TestNode | SuiteNode)[]
  beforeAll: HookFunction[]
  afterAll: HookFunction[]
  beforeEach: HookFunction[]
  afterEach: HookFunction[]
}

function createSuite(name: string, mode: Mode): SuiteNode {
  return { kind: 'suite', name: name, mode: mode, children: [], beforeAll: [], afterAll: [], beforeEach: [], afterEach: [] }
}

let root = createSuite('', 'run')
let current = root
let running = false

/** Starts collecting a new file's tests. */
export function resetCollection(): SuiteNode {
  root = createSuite('', 'run')
  current = root
  running = false
  return root
}

/** Returns the full name path of every test under a suite, in order. */
export function listTests(suite: SuiteNode, path: string[] = []): string[][] {
  return suite.children.flatMap((child) => {
    const childPath = [...path, child.name]
    return child.kind === 'suite' ? listTests(child, childPath) : [childPath]
  })
}

/** Rejects new tests and hooks once the file's tests have started. */
export function finishCollection(): void {
  running = true
}

function assertCollecting(name: string) {
  if (running) throw new Error(`${name}() must be called while the file loads, not inside a test or hook.`)
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return typeof value === 'object' && value !== null && 'then' in value
}

function addSuite(name: string, body: () => void, mode: Mode) {
  assertCollecting('describe')
  const suite = createSuite(name, mode)
  current.children.push(suite)
  const parent = current
  current = suite
  try {
    const result: unknown = body()
    if (isPromiseLike(result)) throw new Error(`describe('${name}') must not return a promise. Do async setup in beforeAll.`)
  } finally {
    current = parent
  }
}

function addTest(name: string, fn: TestFunction | undefined, mode: Mode, timeout: number | undefined) {
  assertCollecting('test')
  current.children.push({ kind: 'test', name: name, fn: fn, mode: mode, timeout: timeout })
}

/** Groups tests. Its hooks apply to every test inside it. */
export interface Describe {
  (name: string, body: () => void): void
  /** Runs only this group and other `.only` tests or groups in the file. */
  only(name: string, body: () => void): void
  /** Skips this group. */
  skip(name: string, body: () => void): void
}

/** Declares a test. */
export interface Test {
  (name: string, fn: TestFunction, timeout?: number): void
  /** Runs only this test and other `.only` tests or groups in the file. */
  only(name: string, fn: TestFunction, timeout?: number): void
  /** Skips this test. */
  skip(name: string, fn?: TestFunction, timeout?: number): void
  /** Lists a test that is not written yet. */
  todo(name: string): void
}

export const describe: Describe = Object.assign((name: string, body: () => void) => addSuite(name, body, 'run'), {
  only: (name: string, body: () => void) => addSuite(name, body, 'only'),
  skip: (name: string, body: () => void) => addSuite(name, body, 'skip'),
})

/**
 * Declares a test. The optional timeout, in milliseconds, replaces the run's `--test-timeout` for this test.
 * @example
 * test('adds', () => {
 *   expect(1 + 1).toBe(2)
 * })
 */
export const test: Test = Object.assign((name: string, fn: TestFunction, timeout?: number) => addTest(name, fn, 'run', timeout), {
  only: (name: string, fn: TestFunction, timeout?: number) => addTest(name, fn, 'only', timeout),
  skip: (name: string, fn?: TestFunction, timeout?: number) => addTest(name, fn, 'skip', timeout),
  todo: (name: string) => addTest(name, undefined, 'todo', undefined),
})

/** Alias of {@linkcode test}. */
export const it: Test = test

/** Runs once before the tests in the current group, or in the file at the top level. */
export function beforeAll(fn: HookFunction): void {
  assertCollecting('beforeAll')
  current.beforeAll.push(fn)
}

/** Runs once after the tests in the current group, or in the file at the top level. */
export function afterAll(fn: HookFunction): void {
  assertCollecting('afterAll')
  current.afterAll.push(fn)
}

/** Runs before each test in the current group and nested groups. */
export function beforeEach(fn: HookFunction): void {
  assertCollecting('beforeEach')
  current.beforeEach.push(fn)
}

/** Runs after each test in the current group and nested groups. */
export function afterEach(fn: HookFunction): void {
  assertCollecting('afterEach')
  current.afterEach.push(fn)
}
