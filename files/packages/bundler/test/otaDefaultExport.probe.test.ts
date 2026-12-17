import { expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { splitStaticFramework } from '../src/staticFramework'

const dir = resolve(import.meta.dir, 'fixtures/otaDefault')
const esmApp = resolve(dir, 'esmApp.ts')
const cjsApp = resolve(dir, 'cjsApp.ts')
const opts = { mode: 'production' as const, platform: 'ios' as const }

function run(script: string): unknown {
  const json: unknown = runInNewContext(script)
  if (typeof json !== 'string') throw new Error('script must end with JSON string')
  return JSON.parse(json)
}

async function exec(entry: string, fullSurface: boolean, specifier: string) {
  const split = await splitStaticFramework(entry, opts, false, fullSurface, fullSurface ? [specifier] : undefined)
  try {
    return run(`${split.framework}\n${split.app}\nJSON.stringify(NitroExample.run())`)
  } catch (error) {
    return { error: String(error) }
  }
}

test('legacy split: ESM default import of framework module', async () => {
  const out = await exec(esmApp, false, 'nitro-ui-core/esm')
  console.log('legacy esm ->', JSON.stringify(out))
  expect(out).toEqual({ type: 'function', value: 'Hello x', named: 1 })
})

test('full-surface: ESM default import of framework module', async () => {
  const out = await exec(esmApp, true, 'nitro-ui-core/esm')
  console.log('full-surface esm ->', JSON.stringify(out))
  expect(out).toEqual({ type: 'function', value: 'Hello x', named: 1 })
})

test('legacy split: CJS default import of framework module', async () => {
  const out = await exec(cjsApp, false, 'nitro-ui-core/cjs')
  console.log('legacy cjs ->', JSON.stringify(out))
  expect(out).toEqual({ type: 'function', value: 'Hi y' })
})

test('full-surface: CJS default import of framework module', async () => {
  const out = await exec(cjsApp, true, 'nitro-ui-core/cjs')
  console.log('full-surface cjs ->', JSON.stringify(out))
  expect(out).toEqual({ type: 'function', value: 'Hi y' })
})
