import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { splitStaticFramework } from '../src/staticFramework'

const fixtureDir = resolve(import.meta.dir, 'fixtures/staticFramework')

async function runFullSurface(name: string, source: string, specifiers: string[]): Promise<unknown> {
  const scratch = await mkdtemp(join(fixtureDir, `.probe-${name}-`))
  try {
    const entry = join(scratch, 'app.ts')
    await writeFile(entry, source)
    const split = await splitStaticFramework(entry, { mode: 'production', platform: 'ios' }, false, true, specifiers)
    let json: unknown
    try {
      json = runInNewContext(`${split.framework}\n${split.app}\nJSON.stringify(NitroExample.run())`)
    } catch (error) {
      console.log(`[probe ${name}] runtime error: ${String(error)}`)
      throw error
    }
    console.log(`[probe ${name}] ${String(json)}`)
    return JSON.parse(String(json))
  } finally {
    await rm(scratch, { recursive: true, force: true })
  }
}

test('probe: two specifiers re-exporting one module share state', async () => {
  const out = await runFullSurface(
    'shared',
    `import { increment, count as sharedCount } from 'nitro-ui-core/shared'\nimport { count, greet } from 'nitro-ui-core/fixture'\nexport function run() { increment(); return { count: count, sharedCount: sharedCount, greeting: greet('s') } }\n`,
    ['nitro-ui-core/fixture', 'nitro-ui-core/shared'],
  )
  expect(out).toEqual({ count: 1, sharedCount: 1, greeting: 'Hello s' })
})

test('probe: CJS object module default + named imports', async () => {
  const out = await runFullSurface(
    'cjs',
    `import cjs, { greet, value } from 'nitro-ui-core/cjs'\nexport function run() { return { greeting: greet('c'), value: value, defaultValue: cjs.value } }\n`,
    ['nitro-ui-core/cjs', 'nitro-ui-core/fixture'],
  )
  expect(out).toEqual({ greeting: 'Hi c', value: 7, defaultValue: 7 })
})

test('probe: CJS function module default import is callable', async () => {
  const out = await runFullSurface(
    'fn',
    `import hello from 'nitro-ui-core/fn'\nexport function run() { return { kind: typeof hello, out: typeof hello === 'function' ? hello('x') : null } }\n`,
    ['nitro-ui-core/fixture', 'nitro-ui-core/fn'],
  )
  expect(out).toEqual({ kind: 'function', out: 'fn x' })
})

test('probe: ESM default export import is the default value', async () => {
  const out = await runFullSurface(
    'default',
    `import make, { named } from 'nitro-ui-core/defaulted'\nexport function run() { return { kind: typeof make, out: typeof make === 'function' ? make('y') : null, named: named } }\n`,
    ['nitro-ui-core/defaulted', 'nitro-ui-core/fixture'],
  )
  expect(out).toEqual({ kind: 'function', out: 'made y', named: 3 })
})
