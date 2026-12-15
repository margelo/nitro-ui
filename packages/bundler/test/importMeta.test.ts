import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dev } from 'rolldown/experimental'
import { devServerDefine } from '../src/buildOptions'
import { createHMR } from '../src/client/hmr'
import type { Patch } from '../src/protocol'

declare global {
  var nitroImportMetaRead: { mode: unknown; url: unknown } | undefined
  var nitroImportMetaValue: string | undefined
}

// Hermes evaluates the dev bundle and every Fast Refresh patch as a script, where `import.meta` is a syntax error.
test('the dev bundle and its Fast Refresh patch replace import.meta and keep import.meta.hot', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'nitro-ui-import-meta-'))
  const entry = join(directory, 'entry.ts')
  const dependency = join(directory, 'dependency.ts')
  const moduleSource = (value: string) => `
    globalThis.nitroImportMetaRead = { mode: import.meta.env?.MODE, url: import.meta.url }
    export const value = ${JSON.stringify(value)}
    import.meta.hot.accept((next) => { globalThis.nitroImportMetaValue = String(next.value) })
  `
  await writeFile(dependency, moduleSource('before'))
  await writeFile(entry, "import { value } from './dependency'\nglobalThis.nitroImportMetaValue = value\n")

  const output = Promise.withResolvers<string>()
  const patch = Promise.withResolvers<Patch>()
  const engine = await dev({
    input: entry,
    platform: 'neutral',
    transform: { define: devServerDefine },
    preserveEntrySignatures: false,
    experimental: { devMode: { implement: '', lazy: false } },
  }, { file: 'app.js', format: 'esm', codeSplitting: false }, {
    watch: { skipWrite: true, watcher: { usePolling: true, pollInterval: 50 } },
    onOutput(result) {
      if (result instanceof Error) output.reject(result)
      else output.resolve(result.output[0].code)
    },
    onHmrUpdates(result) {
      if (result instanceof Error) return patch.reject(result)
      for (const { update } of result.updates) {
        if (update.type === 'Patch') patch.resolve(update)
      }
    },
  })

  try {
    await engine.run()
    await engine.registerClient('import-meta-test')
    const applyUpdate = createHMR('import-meta-test')
    const bundle = await output.promise
    expect(bundle).not.toContain('import.meta')
    globalThis.eval(bundle)
    await engine.notifyPayloadDelivered('app.js')
    expect(globalThis.nitroImportMetaValue).toBe('before')
    expect(globalThis.nitroImportMetaRead).toEqual({ mode: undefined, url: undefined })

    await writeFile(dependency, moduleSource('after'))
    const update = await patch.promise
    expect(update.code).not.toContain('import.meta')
    // The accept handler only runs when Rolldown still wired up `import.meta.hot`.
    expect(applyUpdate(update)).toBe(true)
    expect(globalThis.nitroImportMetaValue).toBe('after')
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
    globalThis.nitroImportMetaRead = undefined
    globalThis.nitroImportMetaValue = undefined
  }
}, 15000)
