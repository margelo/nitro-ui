import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

let app: string
let url: string
let server: Bun.Subprocess<'ignore', 'pipe', 'inherit'>

beforeAll(async () => {
  // Inside the widgets example, so `nitro-ui-widgets` resolves like it does in an app.
  const parent = resolve(import.meta.dir, '../../../apps/widgets-example/.nitro')
  await mkdir(parent, { recursive: true })
  app = await mkdtemp(join(parent, 'preview-test-'))
  const entry = join(app, 'index.ts')
  const widget = join(app, 'widgets/Test.widget.tsx')
  await Bun.write(widget, `
import { defineWidget, Text } from 'nitro-ui-widgets'

export default defineWidget({
  kind: 'test',
  displayName: 'Test',
  description: 'Test',
  families: ['small'],
  placeholder: '',
  async timeline() {
    const response = await fetch('https://example.com/preview')
    return { entries: [{ date: new Date(), data: await response.text() }], refresh: 'never' }
  },
  render(text) {
    return <Text>{text}</Text>
  },
})
`.trimStart())
  const widgetsEntry = join(app, 'widgets.entry.ts')
  await writeFile(entry, 'export {}')
  await writeFile(widgetsEntry, `import widget from ${JSON.stringify(widget)}\nconsole.log(widget)`)

  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port
  await probe.stop()
  if (port === undefined) throw new Error('The port probe has no port.')
  url = `http://localhost:${port}`
  server = Bun.spawn([
    process.execPath, resolve(import.meta.dir, '../src/dev.ts'), entry,
    '--ios-project', join(app, 'ios/App.xcodeproj'),
    '--ios-scheme', 'App',
    '--react-compiler', 'true',
    '--root', app,
    '--plugins', '[]',
    '--widgets-entry', widgetsEntry,
    '--widgets-directory', join(app, 'widgets'),
  ], { cwd: app, env: { ...process.env, NITRO_DEV_SERVER_URL: url }, stdin: 'ignore', stdout: 'pipe', stderr: 'inherit' })
  let output = ''
  const decoder = new TextDecoder()
  for await (const chunk of server.stdout) {
    output += decoder.decode(chunk, { stream: true })
    if (output.includes(`NitroUI waiting on ${url}`)) return
  }
  throw new Error(`The dev server exited early:\n${output}`)
}, 30000)

afterAll(async () => {
  server.kill('SIGTERM')
  await server.exited
  await rm(app, { recursive: true, force: true })
})

test('a preview uses the fetch of the running app instead of installing its own', async () => {
  const response = await fetch(`${url}/widgets-preview.js?platform=ios`)
  const code = await response.text()
  expect(response.status).toBe(200)
  expect(code).toContain('https://example.com/preview')
  expect(code).not.toContain('installNetworkingGlobals')
}, 30000)
