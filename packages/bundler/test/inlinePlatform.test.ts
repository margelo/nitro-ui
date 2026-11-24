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

test('a parameter or variable named Platform is not replaced', async () => {
  const code = await bundledCode('shadowed.ts', 'ios')
  // Every `Platform.OS` in the fixture reads a local `Platform`, so none becomes "ios".
  expect(code).not.toContain('"ios"')
  expect(code).toContain('parameter-android')
  // The import is still replaced after a block that hides it, and where nothing hides it.
  expect(code).toContain('after-block-ios')
  expect(code).not.toContain('after-block-android')
  expect(code).toContain('imported-ios')
  expect(code).not.toContain('imported-android')
})

test('a replaced call keeps code without semicolons working', async () => {
  const code = await bundledCode('noSemicolons.ts', 'ios')
  // The value would otherwise join the previous line and call `{ name: "marker" }`.
  expect(code).toContain('const marker = { name: "marker" };\n(() => console.log(marker))();')
  // Statements that are not in a list keep their meaning.
  expect(code).toContain('if (enabled) (() => console.log("guarded-ios"))();')
  expect(code).toContain('return { name: "returned-ios" };')
})

test('nested Platform.select calls fail the build', async () => {
  await expect(bundledCode('nested.ts', 'ios')).rejects.toThrow('Platform.select calls can\'t be nested')
})

test('Platform.OS inside Platform.select fails the build', async () => {
  await expect(bundledCode('selectOS.ts', 'ios')).rejects.toThrow('Platform.OS can\'t be used inside Platform.select')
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
