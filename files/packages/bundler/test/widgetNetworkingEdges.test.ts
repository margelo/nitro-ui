import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { bundle } from '../src/bundle'

let directory: string
beforeAll(async () => { directory = await mkdtemp(join(tmpdir(), 'widget-networking-edges-')) })
afterAll(() => rm(directory, { recursive: true, force: true }))
let apps = 0

async function build(files: Record<string, string>) {
  apps++
  const root = join(directory, String(apps))
  for (const [name, code] of Object.entries(files)) {
    const file = join(root, name)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, code)
  }
  const output = await bundle(join(root, 'index.ts'), undefined, { target: 'widget', platform: 'ios', reactCompiler: false, appPlugins: { root: root, entries: [] } })
  const [chunk] = output.output
  return { code: chunk.code, networking: chunk.moduleIds.some((id) => id.endsWith('installNetworkingGlobals.ts')) }
}

const pkg = (main: string, code: string) => ({
  'index.ts': "import { load } from 'client'\nconsole.log(load)",
  'node_modules/client/package.json': JSON.stringify({ name: 'client', main: main }),
  [`node_modules/client/${main}`]: code,
})

test('EDGE esm package in .mjs gets networking', async () => {
  expect((await build(pkg('index.mjs', "export const load = () => fetch('/')"))).networking).toBe(true)
})

test('EDGE commonjs package with a hashbang still bundles and gets networking', async () => {
  const result = await build(pkg('index.js', "#!/usr/bin/env node\nmodule.exports = { load: () => fetch('/') }"))
  expect(result.networking).toBe(true)
})

test('EDGE export default fetch', async () => {
  expect((await build({ 'index.ts': 'export default fetch' })).networking).toBe(true)
})

test('EDGE export { fetch } (whole module)', async () => {
  expect((await build({ 'index.ts': 'export { fetch }' })).networking).toBe(true)
})

test('EDGE destructuring assignment to the fetch global still bundles', async () => {
  const result = await build({ 'index.ts': "({ fetch } = { fetch: (() => 'mock') as any })\nexport const value = 1" })
  expect(typeof result.code).toBe('string')
})

test('EDGE array destructuring assignment to the fetch global still bundles', async () => {
  const result = await build({ 'index.ts': "[fetch] = [(() => 'mock') as any]\nexport const value = 1" })
  expect(typeof result.code).toBe('string')
})

test('EDGE AbortSignal.timeout gets networking', async () => {
  expect((await build({ 'index.ts': 'export const s = () => AbortSignal.timeout(1000)' })).networking).toBe(true)
})

test('EDGE self.fetch gets networking', async () => {
  expect((await build({ 'index.ts': "export const load = () => self.fetch('/')" })).networking).toBe(true)
})
