import { afterEach, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { runHarness } from 'nitro-ui-harness/host'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

/** Stands in for the app's harness runtime: each file reports one passing test. */
function startRuntime(port: number, onReload: () => void) {
  const socket = new WebSocket(`ws://localhost:${port}/harness?platform=ios`)
  const send = (message: unknown) => socket.send(JSON.stringify(message))
  socket.addEventListener('open', () => send({ type: 'hello', platform: 'ios' }))
  socket.addEventListener('message', (event) => {
    const message: { type: string } = JSON.parse(String(event.data))
    if (message.type === 'reload') {
      socket.close()
      onReload()
      return
    }
    send({ type: 'collected', paths: [['passes']] })
    send({ type: 'test-start', path: ['passes'], timeout: 5_000 })
    send({ type: 'test-result', path: ['passes'], status: 'passed', duration: 1, errors: [] })
    send({ type: 'file-done', errors: [] })
  })
}

test('the run continues with the next file when the app stops while it reloads', async () => {
  // Inside the repo, so the bundled runner resolves the framework packages.
  const root = await mkdtemp(join(import.meta.dir, 'harness-'))
  roots.push(root)
  await mkdir(join(root, '__tests__'))
  await writeFile(join(root, 'index.ts'), '')
  for (const name of ['a', 'b', 'c']) await writeFile(join(root, `__tests__/${name}.harness.ts`), '')

  let launches = 0
  const summary = await runHarness({
    root: root,
    entry: join(root, 'index.ts'),
    platform: 'ios',
    patterns: [],
    ignored: [],
    testNamePattern: undefined,
    testTimeout: 5_000,
    launchTimeout: 2_000,
    reactCompiler: false,
    plugins: [],
    envFile: undefined,
    launch: async (_, port) => {
      launches++
      const launch = launches
      // The first launch stops on its first reload, and later ones reload normally.
      const reload = () => {
        if (launch > 1) startRuntime(port, reload)
      }
      startRuntime(port, reload)
    },
  })
  expect(launches).toBe(2)
  expect(summary.files).toEqual({ passed: 3, failed: 0 })
}, 60_000)
