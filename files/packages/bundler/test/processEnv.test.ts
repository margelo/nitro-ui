import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import vm from 'node:vm'
import { build, type Plugin } from 'rolldown'
import { buildOptions } from '../src/buildOptions'
import type { BundleMode } from '../src/bundle'

const entry = resolve(import.meta.dir, 'fixtures/processEnv/app.ts')

const stubs: Record<string, string> = {
  'nitro-ui-core': `export class AnimationFrameScheduler { requestAnimationFrame() { return 0 } cancelAnimationFrame() {} }
export class Performance {}
export class Timers { setTimeout() { return 0 } clearTimeout() {} setInterval() { return 0 } clearInterval() {} }
export const Logger = { info() {}, debug() {}, warn() {}, error() {} }
`,
  'nitro-ui-core/url': `export class NativeURL { static parse() { return undefined } static canParse() { return false } }
export class NativeURLSearchParams {}
`,
  'nitro-networking/installNetworkingGlobals': 'export function installNetworkingGlobals() {}\n',
}

const stubPlugin: Plugin = {
  name: 'native-stubs',
  resolveId(source) {
    if (source in stubs) return '\0stub:' + source
    if (source === 'nitro-core' || source.startsWith('nitro-core/')) return '\0stub:empty'
    return null
  },
  load(id) {
    if (id === '\0stub:empty') return 'export {}\n'
    if (id.startsWith('\0stub:')) return stubs[id.slice(6)]
    return null
  },
}

async function run(mode: BundleMode) {
  const assetCatalog = await mkdtemp(join(tmpdir(), 'nitro-env-test-'))
  try {
    const input = buildOptions(entry, { mode, assetCatalog })
    const result = await build({ ...input, plugins: [stubPlugin, input.plugins], write: false, output: { format: 'iife', name: 'NitroExample' } })
    const chunk = result.output.find((o) => o.type === 'chunk') as any
    const dir = process.env.EVIDENCE_DIR
    if (dir) { await mkdir(dir, { recursive: true }); await writeFile(join(dir, `processEnv-${mode}.js`), chunk.code) }
    const context: any = { HermesInternal: { enqueueJob() {} } }
    vm.runInNewContext(chunk.code, context)
    const out = JSON.parse(JSON.stringify(context.__result))
    console.log(`[${mode}]`, JSON.stringify(out))
    return out
  } finally {
    await rm(assetCatalog, { recursive: true, force: true })
  }
}

for (const mode of ['development', 'production'] as const) {
  test(`process.env shim behaves like Node in ${mode} builds`, async () => {
    const r = await run(mode)
    expect(r.typeofEnv).toEqual({ ok: 'object' })
    expect(r.inDebug).toEqual({ ok: false })
    expect(r.inNodeEnv).toEqual({ ok: true })
    expect(r.missing).toEqual({})
    expect(r.indirect).toEqual({ ok: mode })
    expect(r.destructured).toEqual({ ok: mode })
    expect(r.spread).toEqual({ ok: JSON.stringify({ NODE_ENV: mode }) })
    expect(r.keys).toEqual({ ok: 'NODE_ENV' })
    expect(r.direct).toEqual({ ok: mode })
  })
}
