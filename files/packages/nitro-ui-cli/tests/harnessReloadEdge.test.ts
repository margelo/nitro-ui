import { afterEach, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { runHarness } from 'nitro-ui-harness/host'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

type Hooks = { onRun?: () => 'pass' | 'crash'; onReload: () => void }

function startRuntime(port: number, hooks: Hooks) {
  const socket = new WebSocket(`ws://localhost:${port}/harness?platform=ios`)
  const send = (message: unknown) => socket.send(JSON.stringify(message))
  socket.addEventListener('open', () => send({ type: 'hello', platform: 'ios' }))
  socket.addEventListener('message', (event) => {
    const message: { type: string } = JSON.parse(String(event.data))
    if (message.type === 'reload') {
      socket.close()
      hooks.onReload()
      return
    }
    if (message.type !== 'run') return
    send({ type: 'collected', paths: [['passes']] })
    send({ type: 'test-start', path: ['passes'], timeout: 5_000 })
    if ((hooks.onRun?.() ?? 'pass') === 'crash') {
      socket.close()
      return
    }
    send({ type: 'test-result', path: ['passes'], status: 'passed', duration: 1, errors: [] })
    send({ type: 'file-done', errors: [] })
  })
}

async function project(count: number) {
  const root = await mkdtemp(join(import.meta.dir, 'harness-edge-'))
  roots.push(root)
  await mkdir(join(root, '__tests__'))
  await writeFile(join(root, 'index.ts'), '')
  for (let i = 0; i < count; i++) await writeFile(join(root, `__tests__/f${i}.harness.ts`), '')
  return root
}

function options(root: string, launch: (url: string, port: number) => Promise<void>) {
  return {
    root: root, entry: join(root, 'index.ts'), platform: 'ios' as const, patterns: [], ignored: [],
    testNamePattern: undefined, testTimeout: 5_000, launchTimeout: 1_000, reactCompiler: false,
    plugins: [], envFile: undefined, launch: launch,
  }
}

// Each runtime keeps reloading normally.
function healthy(port: number) {
  const reload = () => startRuntime(port, { onReload: reload })
  startRuntime(port, { onReload: reload })
}

test('EDGE-A relaunch after a stalled reload also never connects: throws after exactly 2 launches', async () => {
  const root = await project(3)
  let launches = 0
  const run = runHarness(options(root, async (_, port) => {
    launches++
    if (launches === 1) startRuntime(port, { onReload: () => {} })
  }))
  await expect(run).rejects.toThrow('did not connect')
  console.log(`EDGE-A launches=${launches}`)
  expect(launches).toBe(2)
}, 60_000)

test('EDGE-B first launch never connects: throws with 1 launch (unchanged)', async () => {
  const root = await project(3)
  let launches = 0
  const run = runHarness(options(root, async () => { launches++ }))
  await expect(run).rejects.toThrow('did not connect')
  console.log(`EDGE-B launches=${launches}`)
  expect(launches).toBe(1)
}, 60_000)

test('EDGE-C every launch stalls on its first reload: one relaunch per file, all pass', async () => {
  const root = await project(4)
  let launches = 0
  const summary = await runHarness(options(root, async (_, port) => {
    launches++
    startRuntime(port, { onReload: () => {} })
  }))
  console.log(`EDGE-C launches=${launches} files=${JSON.stringify(summary.files)}`)
  expect(launches).toBe(4)
  expect(summary.files).toEqual({ passed: 4, failed: 0 })
}, 60_000)

test('EDGE-D crash during the first file, relaunch healthy: run continues (unchanged)', async () => {
  const root = await project(3)
  let launches = 0
  const summary = await runHarness(options(root, async (_, port) => {
    launches++
    if (launches === 1) startRuntime(port, { onRun: () => 'crash', onReload: () => {} })
    else healthy(port)
  }))
  console.log(`EDGE-D launches=${launches} files=${JSON.stringify(summary.files)}`)
  expect(launches).toBe(2)
  expect(summary.files).toEqual({ passed: 2, failed: 1 })
}, 60_000)

test('EDGE-E crash, then the relaunch never connects: throws without a third launch', async () => {
  const root = await project(3)
  let launches = 0
  const run = runHarness(options(root, async (_, port) => {
    launches++
    if (launches === 1) startRuntime(port, { onRun: () => 'crash', onReload: () => {} })
  }))
  await expect(run).rejects.toThrow('did not connect')
  console.log(`EDGE-E launches=${launches}`)
  expect(launches).toBe(2)
}, 60_000)
