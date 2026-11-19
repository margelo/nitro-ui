import { expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { build } from 'rolldown'
import { inlinePlatform, type BundlePlatform } from '../src/inlinePlatform'

async function bundledCode(fixture: string, platform: BundlePlatform) {
  const result = await build({
    input: resolve(import.meta.dir, 'fixtures/platform', fixture),
    plugins: [inlinePlatform(platform)],
    external: ['react-nitro-core'],
    write: false,
  })
  return result.output[0].code
}

test('iOS bundles keep only the iOS value of Platform.select', async () => {
  const code = await bundledCode('app.ts', 'ios')
  expect(code).toContain('ios-value')
  expect(code).not.toContain('android-value')
  expect(code).not.toContain('Platform.select')
})

test('Android bundles keep only the Android value of Platform.select', async () => {
  const code = await bundledCode('app.ts', 'android')
  expect(code).toContain('android-value')
  expect(code).not.toContain('ios-value')
  expect(code).not.toContain('Platform.select')
})

test('iOS bundles leave out Android branches of Platform.OS checks', async () => {
  const code = await bundledCode('os.ts', 'ios')
  expect(code).toContain('ios-value')
  expect(code).not.toContain('android-value')
  expect(code).not.toContain('Platform.OS')
})

test('Android bundles leave out iOS branches of Platform.OS checks', async () => {
  const code = await bundledCode('os.ts', 'android')
  expect(code).toContain('android-value')
  expect(code).not.toContain('ios-value')
  expect(code).not.toContain('Platform.OS')
})
