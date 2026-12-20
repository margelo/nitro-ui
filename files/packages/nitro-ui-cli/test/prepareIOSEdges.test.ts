import { afterAll, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { packageDirectory } from '../src/packageDirectory'
import { prepare } from '../src/prepare'

const roots: string[] = []
afterAll(() => { for (const r of roots) rmSync(r, { recursive: true, force: true }) })

function makeApp(record: string | undefined) {
  const root = mkdtempSync(join(tmpdir(), 'nitro-prepare-edge-'))
  roots.push(root)
  writeFileSync(join(root, 'app.json'), JSON.stringify({ name: 'MyApp' }))
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'my-app', private: true }))
  mkdirSync(join(root, 'ios/NitroUI.xcodeproj'), { recursive: true })
  writeFileSync(join(root, 'ios/NitroUI.xcodeproj/project.pbxproj'), '')
  mkdirSync(join(root, '.nitro/build'), { recursive: true })
  writeFileSync(join(root, '.nitro/build/sentinel'), '')
  if (record !== undefined) writeFileSync(join(root, '.nitro/ios-packages.json'), record)
  return root
}
const sentinel = (root: string) => existsSync(join(root, '.nitro/build/sentinel'))
const framework = resolve(import.meta.dir, '..')

test('EDGE missing record clears build and writes record', async () => {
  const root = makeApp(undefined)
  await prepare(root, false, undefined)
  expect(sentinel(root)).toBe(false)
  const rec = JSON.parse(readFileSync(join(root, '.nitro/ios-packages.json'), 'utf8'))
  expect(rec.packages['nitro-core']).toBe(packageDirectory('nitro-core', framework))
  expect(typeof rec.packages['layout-provider']).toBe('string')
  expect(typeof rec.packages['nitro-hermes']).toBe('string')
})

test('EDGE malformed JSON clears build', async () => {
  const root = makeApp('{not json')
  await prepare(root, false, undefined)
  expect(sentinel(root)).toBe(false)
})

test('EDGE wrong schema clears build', async () => {
  const root = makeApp(JSON.stringify({ packages: { 'nitro-core': 5 } }))
  await prepare(root, false, undefined)
  expect(sentinel(root)).toBe(false)
})

test('EDGE added/removed packages only keeps build', async () => {
  const record = JSON.stringify({ packages: { 'nitro-core': packageDirectory('nitro-core', framework), 'RemovedModule': '/gone/RemovedModule' } })
  const root = makeApp(record)
  await prepare(root, false, undefined)
  expect(sentinel(root)).toBe(true)
  const rec = JSON.parse(readFileSync(join(root, '.nitro/ios-packages.json'), 'utf8'))
  expect(rec.packages['RemovedModule']).toBeUndefined()
})

test('EDGE moved layout-provider clears build', async () => {
  const root = makeApp(JSON.stringify({ packages: { 'layout-provider': '/old/node_modules/nitro-ui-layout-starlight' } }))
  await prepare(root, false, undefined)
  expect(sentinel(root)).toBe(false)
})
