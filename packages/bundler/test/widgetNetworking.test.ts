import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { bundle, type BundleTarget } from '../src/bundle'

// Outside the repository, so nitro-networking only resolves through the bundler.
let directory: string
beforeAll(async () => { directory = await mkdtemp(join(tmpdir(), 'widget-networking-')) })
afterAll(() => rm(directory, { recursive: true, force: true }))

let apps = 0

async function build(files: Record<string, string>, target: BundleTarget = 'widget') {
  apps++
  const root = join(directory, String(apps))
  for (const [name, code] of Object.entries(files)) {
    const file = join(root, name)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, code)
  }
  const output = await bundle(join(root, 'index.ts'), undefined, { target: target, platform: 'ios', reactCompiler: false, appPlugins: { root: root, entries: [] } })
  const [chunk] = output.output
  return { code: chunk.code, networking: chunk.moduleIds.some((id) => id.endsWith('installNetworkingGlobals.ts')) }
}

test.each([
  "export const load = () => fetch('https://example.com')",
  "export const load = () => globalThis.fetch('https://example.com')",
  "const { fetch } = globalThis\nexport const load = () => fetch('https://example.com')",
  'export const request = { fetch }',
  'export const controller = new AbortController()',
  "export const headers = new Headers({ accept: 'text/html' })",
  'export const stream = new ReadableStream()',
])('a widget bundle gets networking for: %s', async (code) => {
  expect((await build({ 'index.ts': code })).networking).toBe(true)
})

test.each([
  "export const load = (api: { fetch(): void }) => api.fetch()",
  'export const load = (fetch: () => void) => fetch()',
  'export const load = () => fetch()\nfunction fetch() {}',
  'export const options = { fetch: 1 }',
  "export const supported = typeof fetch === 'function'",
  'export function load(signal?: AbortSignal, headers?: Headers) { return [signal, headers] }',
  'export type Load = typeof fetch',
  '// fetch runs in the app\nexport const value = 1',
])('a widget bundle stays without networking for: %s', async (code) => {
  expect((await build({ 'index.ts': code })).networking).toBe(false)
})

test('a package that uses fetch gets networking, also as CommonJS', async () => {
  const files = { 'index.ts': "import { load } from 'client'\nconsole.log(load)", 'node_modules/client/package.json': '{ "name": "client", "main": "index.js" }' }
  expect((await build({ ...files, 'node_modules/client/index.js': "export const load = () => fetch('/')" })).networking).toBe(true)
  const result = await build({ ...files, 'node_modules/client/index.js': "module.exports = { load: () => fetch('/client') }" })
  expect(result.networking).toBe(true)
  // Still a CommonJS module, so its exports arrive.
  expect(result.code).toMatch(/module\.exports = \{ load/)
})

test('an app bundle leaves networking to the runtime', async () => {
  expect((await build({ 'index.ts': "export const load = () => fetch('https://example.com')" }, 'app')).networking).toBe(false)
})
