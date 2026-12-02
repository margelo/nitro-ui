import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'rolldown'
import { bundle } from '../src/bundle'
import { optimizeNitroReexports } from '../src/optimizeNitroReexports'

interface Fixture {
  lookups: string[]
  readClock(): unknown
  readCounter(): unknown
  readSlider(): unknown
  readSliderComponent(): unknown
  widget: unknown
  readCamera(): unknown
  readGauge(): unknown
  values: unknown[]
}

async function bundledCode(fixture: string) {
  const result = await build({
    input: resolve(import.meta.dir, 'fixtures/nitro', fixture),
    plugins: [optimizeNitroReexports()],
    write: false,
    output: { format: 'iife', name: 'Fixture' },
  })
  return result.output[0].code
}

function run(code: string): Fixture {
  return new Function(`${code}\nreturn Fixture`)()
}

test('specs read the generated getters without interop helpers', async () => {
  const code = await bundledCode('app.ts')
  expect(code.match(/__toESM\(|__reExport\(/g)).toBeNull()
})

test('class lookups wait for first use and run once', async () => {
  const fixture = run(await bundledCode('app.ts'))
  expect(fixture.lookups).toEqual([])

  expect(fixture.readClock()).toBe(fixture.readClock())
  expect(fixture.readCounter()).toBe(fixture.readCounter())
  expect(fixture.readSlider()).toBe(fixture.readSlider())
  expect(fixture.readSliderComponent()).toBe(fixture.readSliderComponent())
  expect(fixture.lookups).toEqual(['test.Clock', 'test.Counter', 'test.Slider', 'component:Slider'])
})

test('a spec\'s own export wins over its generated export', async () => {
  const fixture = run(await bundledCode('sameName.ts'))
  expect(fixture.widget).toBe('local')
})

test('specs with their own enums, constants and functions read the generated getters directly', async () => {
  const code = await bundledCode('ownExports.ts')
  expect(code.match(/__toESM\(|__reExport\(/g)).toBeNull()

  const fixture = run(code)
  expect(fixture.values).toEqual([1, 10, 1, 10])
  expect(fixture.lookups).toEqual([])
  expect(fixture.readCamera()).toEqual({ name: 'test.Camera' })
  expect(fixture.readGauge()).toEqual({ name: 'test.Gauge' })
})

for (const mode of ['development', 'production'] as const) {
  test(`${mode} bundles read every core and renderer spec without interop helpers`, async () => {
    const assetCatalog = await mkdtemp(join(tmpdir(), 'nitro-bundle-test-'))
    try {
      const entry = resolve(import.meta.dir, 'fixtures/nitro/packages.ts')
      const result = await bundle(entry, undefined, { mode: mode, assetCatalog: assetCatalog })
      // An `export *` from a generated file the plugin doesn't recognize leaves `__reExport` behind.
      expect(result.output[0].code.match(/__reExport\(/g)).toBeNull()
    } finally {
      await rm(assetCatalog, { recursive: true, force: true })
    }
  })
}
