import { afterAll, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildAndroidApp } from '../src/buildAndroid'

type Element = { outputFile: string; filters: { type: string; identifier: string }[] }
const roots: string[] = []
afterAll(() => { for (const root of roots) rmSync(root, { recursive: true, force: true }) })

function lastBuild(elements: Element[], abi: string | undefined) {
  const root = mkdtempSync(join(tmpdir(), 'nitro-abi-'))
  roots.push(root)
  writeFileSync(join(root, 'app.json'), JSON.stringify({ name: 'MyApp' }))
  const apks = join(root, '.nitro/android/apks')
  mkdirSync(apks, { recursive: true })
  writeFileSync(join(apks, 'debug.json'), JSON.stringify({ applicationId: 'com.example.app', elements }))
  return buildAndroidApp({ root, release: false, device: undefined, abi, variant: undefined, build: false })
}

const universal: Element = { outputFile: 'universal.apk', filters: [] }
const arm64: Element = { outputFile: 'arm64.apk', filters: [{ type: 'ABI', identifier: 'arm64-v8a' }] }
const arm64b: Element = { outputFile: 'arm64-b.apk', filters: [{ type: 'ABI', identifier: 'arm64-v8a' }] }
const x86: Element = { outputFile: 'x86_64.apk', filters: [{ type: 'ABI', identifier: 'x86_64' }] }

test('C1 universal+splits, arm64 -> arm64 split', async () => {
  expect((await lastBuild([universal, arm64, x86], 'arm64-v8a')).apk).toBe('arm64.apk')
})
test('C2 universal+splits (split listed first), x86_64 -> x86 split', async () => {
  expect((await lastBuild([x86, arm64, universal], 'x86_64')).apk).toBe('x86_64.apk')
})
test('C3 universal+splits, no abi -> universal', async () => {
  expect((await lastBuild([universal, arm64, x86], undefined)).apk).toBe('universal.apk')
})
test('C4 universal + non-matching split, arm64 -> universal', async () => {
  expect((await lastBuild([universal, x86], 'arm64-v8a')).apk).toBe('universal.apk')
})
test('C5 universal only, arm64 -> universal', async () => {
  expect((await lastBuild([universal], 'arm64-v8a')).apk).toBe('universal.apk')
})
test('C6 splits only, arm64 -> arm64', async () => {
  expect((await lastBuild([arm64, x86], 'arm64-v8a')).apk).toBe('arm64.apk')
})
test('C7 splits only, no abi -> throws', async () => {
  await expect(lastBuild([arm64, x86], undefined)).rejects.toThrow('universal APK or one APK')
})
test('C8 duplicate matching splits + universal -> throws', async () => {
  await expect(lastBuild([universal, arm64, arm64b], 'arm64-v8a')).rejects.toThrow('universal APK or one APK')
})
test('C9 two universals, no splits -> throws', async () => {
  await expect(lastBuild([universal, { outputFile: 'u2.apk', filters: [] }], 'arm64-v8a')).rejects.toThrow('universal APK or one APK')
})
