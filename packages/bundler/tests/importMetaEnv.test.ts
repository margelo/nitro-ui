import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dev } from 'rolldown/experimental'

// Hermes rejects `import.meta` ("'import.meta' is currently unsupported"), so the Debug bundle and
// every Fast Refresh patch must not contain it. The options mirror startEngine in src/dev.ts.
const hermesc = join(import.meta.dir, `../../nitro-hermes/compilers/${process.platform}-${process.arch}/bin/hermesc`)

async function compiles(directory: string, name: string, code: string) {
  const file = join(directory, name)
  await writeFile(file, code)
  const result = Bun.spawnSync([hermesc, '-emit-binary', '-out', `${file}.hbc`, file], { stderr: 'pipe', stdout: 'pipe' })
  return { ok: result.exitCode === 0, error: result.stderr.toString() }
}

test('Debug bundle and Fast Refresh patch compile in Hermes when code reads import.meta.env', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'nitro-ui-import-meta-'))
  const entry = join(directory, 'entry.ts')
  const dependency = join(directory, 'dependency.ts')
  const moduleSource = (value: string) => `
    globalThis.auditMode = import.meta.env?.MODE
    export const value = ${JSON.stringify(value)}
    import.meta.hot.accept(() => {})
  `
  await writeFile(dependency, moduleSource('before'))
  await writeFile(entry, "import { value } from './dependency'\nglobalThis.value = value\n")

  const output = Promise.withResolvers<string>()
  const patch = Promise.withResolvers<string>()
  const engine = await dev({
    input: entry,
    platform: 'neutral',
    preserveEntrySignatures: false,
    transform: { define: { __DEV__: 'true', 'process.env.NODE_ENV': '"development"' } },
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
        if (update.type === 'Patch') patch.resolve(update.code)
      }
    },
  })

  try {
    await engine.run()
    await engine.registerClient('import-meta-test')
    const bundle = await output.promise
    await engine.notifyPayloadDelivered('app.js')
    const initial = await compiles(directory, 'app.js', bundle)
    expect(initial.error).not.toContain('import.meta')
    expect(initial.ok).toBe(true)

    await writeFile(dependency, moduleSource('after'))
    const update = await compiles(directory, 'patch.js', await patch.promise)
    expect(update.error).not.toContain('import.meta')
    expect(update.ok).toBe(true)
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
}, 15000)
