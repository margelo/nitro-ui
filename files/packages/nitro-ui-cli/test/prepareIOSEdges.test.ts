import { afterAll, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepare } from '../src/prepare'

const roots: string[] = []
afterAll(() => { for (const r of roots) rmSync(r, { recursive: true, force: true }) })

function makeApp(): string {
  const root = mkdtempSync(join(tmpdir(), 'nitro-prepare-edge-'))
  roots.push(root)
  writeFileSync(join(root, 'app.json'), JSON.stringify({ name: 'MyApp' }))
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'my-app', private: true }))
  mkdirSync(join(root, 'ios/NitroUI.xcodeproj'), { recursive: true })
  return root
}
const sentinel = (root: string) => join(root, '.nitro/build/sentinel')
const record = (root: string) => join(root, '.nitro/ios-packages.json')
function writeBuild(root: string) {
  mkdirSync(join(root, '.nitro/build'), { recursive: true })
  writeFileSync(sentinel(root), '')
}
function readRecord(root: string): Record<string, string> {
  return JSON.parse(readFileSync(record(root), 'utf8')).packages
}

async function currentPackages(): Promise<Record<string, string>> {
  const root = makeApp()
  await prepare(root, false)
  return readRecord(root)
}

test('missing record clears the build and writes a record', async () => {
  const root = makeApp()
  writeBuild(root)
  await prepare(root, false)
  console.log('EDGE missing-record sentinel=' + existsSync(sentinel(root)))
  expect(existsSync(sentinel(root))).toBe(false)
  expect(readRecord(root)['nitro-core']).toBeString()
})

test('malformed JSON record clears the build', async () => {
  const root = makeApp()
  writeBuild(root)
  mkdirSync(join(root, '.nitro'), { recursive: true })
  writeFileSync(record(root), '{not json')
  await prepare(root, false)
  console.log('EDGE malformed sentinel=' + existsSync(sentinel(root)))
  expect(existsSync(sentinel(root))).toBe(false)
  expect(readRecord(root)['nitro-core']).toBeString()
})

test('record with wrong shape clears the build', async () => {
  const root = makeApp()
  writeBuild(root)
  writeFileSync(record(root), JSON.stringify({ packages: { 'nitro-core': 1 } }))
  await prepare(root, false)
  console.log('EDGE wrong-shape sentinel=' + existsSync(sentinel(root)))
  expect(existsSync(sentinel(root))).toBe(false)
})

test('added and removed packages keep the build', async () => {
  const current = await currentPackages()
  console.log('EDGE current keys=' + Object.keys(current).join(','))
  const previous: Record<string, string> = { ...current }
  delete previous['nitro-hermes']
  previous['RemovedModule'] = '/old/node_modules/removed-module'
  const root = makeApp()
  writeBuild(root)
  writeFileSync(record(root), JSON.stringify({ packages: previous }))
  await prepare(root, false)
  console.log('EDGE added-removed sentinel=' + existsSync(sentinel(root)))
  expect(existsSync(sentinel(root))).toBe(true)
  const written = readRecord(root)
  expect(written['nitro-hermes']).toBe(current['nitro-hermes'])
  expect(written['RemovedModule']).toBeUndefined()
})

test('moved layout-provider alone clears the build', async () => {
  const current = await currentPackages()
  const root = makeApp()
  writeBuild(root)
  writeFileSync(record(root), JSON.stringify({ packages: { ...current, 'layout-provider': '/old/layout' } }))
  await prepare(root, false)
  console.log('EDGE provider-moved sentinel=' + existsSync(sentinel(root)))
  expect(existsSync(sentinel(root))).toBe(false)
})
