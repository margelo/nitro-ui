import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { build, type InputOptions } from 'rolldown'
import { resolveOptions } from '../src/resolveOptions'

const files: Record<string, string> = {
  'esm.mjs': 'export const file = "esm.mjs"\n',
  'common.cjs': 'exports.file = "common.cjs"\n',
  'typed.mts': 'export const file: string = "typed.mts"\n',
  'typedCommon.cts': 'export const file: string = "typedCommon.cts"\n',
  'node_modules/pkg-mjs/package.json': JSON.stringify({ name: 'pkg-mjs', main: 'index' }),
  'node_modules/pkg-mjs/index.mjs': 'export const file = "pkg-mjs/index.mjs"\n',
  'node_modules/pkg-deep/package.json': JSON.stringify({ name: 'pkg-deep' }),
  'node_modules/pkg-deep/util.cjs': 'exports.file = "pkg-deep/util.cjs"\n',
}

const oldResolve: NonNullable<InputOptions['resolve']> = { conditionNames: ['nitro-ui'], mainFields: ['module', 'main'] }

let directory: string
beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'nitro-ext-test-'))
  for (const [name, contents] of Object.entries(files)) {
    const path = join(directory, name)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, contents)
  }
})
afterAll(async () => { await rm(directory, { recursive: true, force: true }) })

async function resolved(specifier: string, resolve: NonNullable<InputOptions['resolve']>) {
  const entry = join(directory, `entry-${crypto.randomUUID()}.ts`)
  await writeFile(entry, `import * as m from ${JSON.stringify(specifier)}\nexport const out = m.file\n`)
  try {
    const result = await build({ input: entry, resolve, write: false, logLevel: 'silent', onLog() {} })
    const code = result.output[0].code
    const match = /"([^"]+\.(?:mjs|cjs|mts|cts))"/.exec(code)
    return match?.[1] ?? 'RESOLVED(no-marker)'
  } catch (error) {
    return 'ERROR: ' + String((error as Error).message).split('\n')[0].slice(0, 120)
  }
}

for (const specifier of ['./esm', './common', './typed', './typedCommon', 'pkg-mjs', 'pkg-deep/util']) {
  test(`extensionless ${specifier} resolves as before`, async () => {
    const before = await resolved(specifier, oldResolve)
    const noPlatform = await resolved(specifier, resolveOptions(undefined))
    const ios = await resolved(specifier, resolveOptions('ios'))
    console.log(`RESULT ${specifier} | old=${before} | new(undefined)=${noPlatform} | new(ios)=${ios}`)
    expect(noPlatform).toBe(before)
    expect(ios).toBe(before)
  })
}
