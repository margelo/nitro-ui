import { expect, mock, test } from 'bun:test'
import { appendFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const evidence = process.env.EVIDENCE_DIR ?? '/tmp/evidence'
mkdirSync(evidence, { recursive: true })
const logFile = join(evidence, 'messages.log')

type Msg = { type: string; [key: string]: unknown }

// Test double with the same next()/receive() semantics as HarnessConnection in server.ts.
class FakeConnection {
  private messages: Msg[] = []
  private waiter: ((m: Msg) => void) | undefined
  private t0 = performance.now()
  constructor(private readonly onHostMessage: (m: any, c: FakeConnection) => void, private readonly label: string) {}
  send(m: any) { this.onHostMessage(m, this) }
  close() {}
  next(timeout: number): Promise<Msg> {
    const queued = this.messages.shift()
    if (queued !== undefined) return Promise.resolve(queued)
    return new Promise((resolve) => {
      const timer = setTimeout(() => { this.waiter = undefined; resolve({ type: 'timeout' }) }, timeout)
      this.waiter = (m) => { clearTimeout(timer); this.waiter = undefined; resolve(m) }
    })
  }
  receive(m: Msg) {
    appendFileSync(logFile, `[${this.label}] +${Math.round(performance.now() - this.t0)}ms ${JSON.stringify(m).slice(0, 300)}\n`)
    const w = this.waiter
    if (w !== undefined) w(m)
    else this.messages.push(m)
  }
}

const pending: FakeConnection[] = []

mock.module('../src/host/server', () => ({
  startHarnessServer: async () => ({
    url: 'http://localhost:1',
    port: 1,
    nextConnection: async () => pending.shift(),
    symbolicate: async (s: string) => s,
    stop: async () => {},
  }),
  HarnessConnection: FakeConnection,
}))

const { runHarness } = await import('../src/host/runHarness')
const { execute } = await import('../src/execute')
const { resetCollection, finishCollection, listTests, describe, beforeEach, afterEach, it } = await import('../src/collect')

const root = mkdtempSync(join(tmpdir(), 'harness-root-'))
writeFileSync(join(root, 'slow.harness.ts'), '')

async function runWith(label: string, app: (m: any, c: FakeConnection) => void, testTimeout: number) {
  const lines: string[] = []
  const original = console.log
  console.log = (...args: unknown[]) => { lines.push(args.map(String).join(' ')) }
  const start = performance.now()
  try {
    const summary = await runHarness({
      root: root, entry: join(root, 'index.ts'), platform: 'ios', patterns: [], ignored: [],
      testNamePattern: undefined, testTimeout: testTimeout, launchTimeout: 5_000, reactCompiler: false, plugins: [],
      launch: async () => {
        const c = new FakeConnection(app, label)
        c.receive({ type: 'hello', platform: 'ios' })
        pending.push(c)
      },
    } as any)
    const elapsed = performance.now() - start
    const output = lines.join('\n')
    appendFileSync(join(evidence, 'harness-output.log'), `=== ${label} (${Math.round(elapsed)} ms)\n${output}\n`)
    original(`[${label}] elapsed=${Math.round(elapsed)}ms summary=${JSON.stringify(summary.tests)}`)
    const failure = lines.find((l) => l.includes('stopped responding') || l.includes('timed out'))
    if (failure !== undefined) original(`[${label}] ${failure.trim()}`)
    return { summary, output, elapsed }
  } finally {
    console.log = original
  }
}

const stepMs = 1_900
const stepTimeout = 2_000
const wait = () => new Promise<void>((resolve) => setTimeout(resolve, stepMs))

test('a test whose steps each fit the timeout but together exceed timeout + 10 s passes', async () => {
  const app = (message: any, conn: FakeConnection) => {
    if (message.type !== 'run') return
    void (async () => {
      const suite = resetCollection()
      describe('slow hooks', () => {
        beforeEach(wait); beforeEach(wait); beforeEach(wait)
        afterEach(wait); afterEach(wait); afterEach(wait)
        it('passes when every step fits its timeout', wait, stepTimeout)
      })
      finishCollection()
      const send = async (m: Msg) => conn.receive(m)
      await send({ type: 'collected', paths: listTests(suite) })
      const errors = await execute(suite, {
        testNamePattern: undefined,
        testTimeout: message.testTimeout,
        onTestStart: (path: string[], timeout: number) => send({ type: 'test-start', path, timeout }),
        onStep: (timeout: number) => send({ type: 'step', timeout }),
        onTestResult: (path: string[], status: string, duration: number, errs: unknown[]) => send({ type: 'test-result', path, status, duration, errors: errs }),
        afterEachTest: async () => {},
        takeUncaughtErrors: () => [],
      } as any)
      await send({ type: 'file-done', errors })
    })()
  }
  const { summary, output } = await runWith('slow-steps', app, stepTimeout)
  expect(output).not.toContain('stopped responding')
  expect(summary.tests).toEqual({ passed: 1, failed: 0, skipped: 0, todo: 0 })
}, 60_000)

test('control: an app that goes silent after a step still trips the watchdog at timeout + 10 s', async () => {
  const app = (message: any, conn: FakeConnection) => {
    if (message.type !== 'run') return
    conn.receive({ type: 'collected', paths: [['hangs']] })
    conn.receive({ type: 'test-start', path: ['hangs'], timeout: stepTimeout })
    conn.receive({ type: 'step', timeout: stepTimeout })
  }
  const { summary, output, elapsed } = await runWith('silent', app, stepTimeout)
  expect(output).toContain('stopped responding')
  expect(summary.tests.failed).toBe(1)
  expect(elapsed).toBeGreaterThan(11_500)
  expect(elapsed).toBeLessThan(13_500)
}, 60_000)
