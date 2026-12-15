import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const devServerPath = resolve(import.meta.dir, '../src/dev.ts')
let app: string
let entry: string

beforeAll(async () => {
  app = await mkdtemp(join(import.meta.dir, 'port-in-use-'))
  await mkdir(join(app, 'src'))
  entry = join(app, 'src/index.ts')
  await writeFile(entry, 'globalThis.x = 1\n')
})

afterAll(async () => {
  await rm(app, { recursive: true, force: true })
})

test('explains an occupied dev server port and exits with 1', async () => {
  const blocker = Bun.serve({ port: 0, fetch: () => new Response('blocker') })
  const port = blocker.port
  try {
    const child = Bun.spawn([
      process.execPath, devServerPath, entry,
      '--ios-project', join(app, 'ios/App.xcodeproj'),
      '--ios-scheme', 'App',
      '--react-compiler', 'false',
      '--root', app,
      '--plugins', '[]',
    ], {
      cwd: app,
      env: { ...process.env, NITRO_DEV_SERVER_URL: `http://localhost:${port}` },
      stdin: 'ignore', stdout: 'pipe', stderr: 'pipe',
    })
    const timer = setTimeout(() => child.kill('SIGKILL'), 60000)
    const [stdout, stderr, code] = await Promise.all([
      new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited,
    ])
    clearTimeout(timer)
    console.log(`PORT=${port} EXIT=${code} SIGNAL=${child.signalCode}`)
    console.log(`--- child stdout ---\n${stdout.slice(0, 1500)}`)
    console.log(`--- child stderr ---\n${stderr.slice(0, 1500)}`)
    const expected = `Port ${port} is already in use. Stop the process that uses it, or set NITRO_DEV_SERVER_URL to use another port, such as http://localhost:${port + 1}.`
    expect(stderr.trim()).toBe(expected)
    expect(stderr).not.toContain('EADDRINUSE')
    expect(stderr).not.toMatch(/\n\s+at /)
    expect(code).toBe(1)
    // The blocker still serves its own requests.
    expect(await fetch(`http://localhost:${port}/`).then(r => r.text())).toBe('blocker')
  } finally {
    await blocker.stop(true)
  }
}, 90000)
