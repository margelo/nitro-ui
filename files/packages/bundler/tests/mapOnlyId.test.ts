import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const devServerPath = resolve(import.meta.dir, '../src/dev.ts')
const dependencySource = (value: string) => `export const value = ${JSON.stringify(value)}\nimport.meta.hot.accept()\n`
const strip = (code: string) => code.replace(/\n\/\/# sourceURL=\S+$/, '')

let app = ''
let dependency = ''
let url = ''
let server: Bun.Subprocess<'ignore', 'pipe', 'inherit'>

function printed(stream: ReadableStream<Uint8Array>, text: string) {
  const { promise, resolve, reject } = Promise.withResolvers<void>()
  const decoder = new TextDecoder()
  let output = ''
  void (async () => {
    for await (const chunk of stream) {
      output += decoder.decode(chunk, { stream: true })
      if (output.includes(text)) resolve()
    }
    reject(new Error(`The dev server exited before printing "${text}":\n${output}`))
  })()
  return promise
}

beforeAll(async () => {
  app = await mkdtemp(join(import.meta.dir, 'map-only-'))
  await mkdir(join(app, 'src'))
  const entry = join(app, 'src/index.ts')
  dependency = join(app, 'src/dependency.android.ts')
  await writeFile(join(app, 'src/dependency.ios.ts'), dependencySource('ios'))
  await writeFile(entry, [
    "import { Platform } from 'nitro-ui-core'",
    "import { value } from './dependency'",
    "globalThis.devServerTest = [value, Platform.select({ ios: 'ios-value', android: 'android-value' })]",
  ].join('\n'))
  await writeFile(dependency, dependencySource('start'))
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port
  await probe.stop()
  url = `http://localhost:${port}`
  server = Bun.spawn([
    process.execPath, devServerPath, entry,
    '--ios-project', join(app, 'ios/App.xcodeproj'), '--ios-scheme', 'App',
    '--react-compiler', 'true', '--root', app, '--plugins', '[]',
  ], { cwd: app, env: { ...process.env, NITRO_DEV_SERVER_URL: url }, stdin: 'ignore', stdout: 'pipe', stderr: 'inherit' })
  await printed(server.stdout, `NitroUI waiting on ${url}`)
}, 30000)

afterAll(async () => {
  server.kill('SIGTERM')
  await server.exited
  await rm(app, { recursive: true, force: true })
})

type Bundle = { status: number; code: string; tag: string | null }
async function fetchBundle(): Promise<Bundle> {
  const response = await fetch(`${url}/app.js?platform=android`)
  return { status: response.status, code: await response.text(), tag: response.headers.get('etag') }
}
async function waitFor(predicate: (bundle: Bundle) => boolean) {
  for (let i = 0; i < 400; i++) {
    const bundle = await fetchBundle()
    if (bundle.status === 200 && predicate(bundle)) return bundle
    await Bun.sleep(25)
  }
  throw new Error('Timed out waiting for the bundle')
}
async function manifestWith(tag: string | null) {
  const response = await fetch(`${url}/manifest?platform=android`, { headers: tag == null ? {} : { 'If-None-Match': tag } })
  const body = response.status === 200 ? JSON.parse(await response.text()) : null
  return { status: response.status, appVersion: body?.versions?.['app.js'] as string | undefined }
}

let before: Bundle
let after: Bundle

test('a map-only edit changes the bundle ID and the manifest stops answering 304 for the old one', async () => {
  const source = dependencySource('map-only')
  await writeFile(dependency, source)
  before = await waitFor((bundle) => bundle.code.includes('map-only'))
  const cached = await manifestWith(before.tag)
  console.log(`MAPONLY before tag=${before.tag} manifest(If-None-Match before)=${cached.status}`)
  expect(cached.status).toBe(304)

  await writeFile(dependency, `// A comment.\n${source}`)
  after = await waitFor((bundle) => bundle.code !== before.code)
  console.log(`MAPONLY after tag=${after.tag} rolldownCodeIdentical=${strip(after.code) === strip(before.code)}`)
  const stale = await manifestWith(before.tag)
  console.log(`MAPONLY manifest(If-None-Match before) after edit=${stale.status} app.js=${stale.appVersion}`)
  expect(after.tag).not.toBe(before.tag)
  expect(stale.status).toBe(200)
  expect(`"${stale.appVersion}"`).toBe(String(after.tag))
  const current = await manifestWith(after.tag)
  expect(current.status).toBe(304)
}, 20000)

test('reverting the edit gives back the original bytes and ID', async () => {
  await writeFile(dependency, dependencySource('map-only'))
  const reverted = await waitFor((bundle) => bundle.code !== after.code)
  console.log(`MAPONLY reverted tag=${reverted.tag} sameBytes=${reverted.code === before.code}`)
  expect(reverted.code).toBe(before.code)
  expect(reverted.tag).toBe(before.tag)
  const again = await fetchBundle()
  expect(again.tag).toBe(before.tag)
}, 20000)
