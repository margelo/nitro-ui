import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dev } from 'rolldown/experimental'
import type { Patch } from '../src/protocol'
import { createHMR } from '../src/client/hmr'

declare global {
  var nitroHmrValue: string | undefined
  var nitroHmrDisposals: number | undefined
}

test('re-runs an accepted module, disposes its old instance, and calls its handler', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'react-nitro-hmr-'))
  const entry = join(directory, 'entry.ts')
  const dependency = join(directory, 'dependency.ts')
  const moduleSource = (value: string) => `
    export const value = ${JSON.stringify(value)}
    import.meta.hot.accept((next) => { globalThis.nitroHmrValue = String(next.value) })
    import.meta.hot.dispose(() => { globalThis.nitroHmrDisposals = (globalThis.nitroHmrDisposals ?? 0) + 1 })
  `
  await writeFile(dependency, moduleSource('before'))
  await writeFile(entry, "import { value } from './dependency'\nglobalThis.nitroHmrValue = value\n")

  const output = Promise.withResolvers<string>()
  const patch = Promise.withResolvers<Patch>()
  const engine = await dev({
    input: entry,
    preserveEntrySignatures: false,
    experimental: { devMode: { implement: '', skipCommonRuntimeInjection: true, lazy: false } },
  }, { file: 'app.js', format: 'iife', codeSplitting: false }, {
    watch: { skipWrite: true, usePolling: true, pollInterval: 50 },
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
    await engine.registerClient('hmr-test')
    globalThis.nitroHmrDisposals = 0
    const applyUpdate = createHMR('hmr-test')
    globalThis.eval(await output.promise)
    await engine.notifyPayloadDelivered('app.js')
    expect(globalThis.nitroHmrValue).toBe('before')

    await writeFile(dependency, moduleSource('after'))
    expect(applyUpdate(await patch.promise)).toBe(true)
    expect(globalThis.nitroHmrValue).toBe('after')
    expect(globalThis.nitroHmrDisposals).toBe(1)
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
    globalThis.nitroHmrValue = undefined
    globalThis.nitroHmrDisposals = undefined
  }
}, 15000)
