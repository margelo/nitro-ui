import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createContext, runInContext } from 'node:vm'
import { dev } from 'rolldown/experimental'
import { DevRuntime } from 'rolldown/experimental/runtime'
import { SourceMaps } from '../src/sourceMaps'

// Base serves /app.js as one script. Head splits it with moduleEnds and SourceMaps.addScripts, and the apps run each module in order.
async function revisionScripts(directory: string, chunk: any): Promise<{ mode: string; codes: string[] }> {
  let split: any
  try { split = await import('../src/bytecodeCompiler') } catch { split = undefined }
  const maps = new SourceMaps(directory) as any
  if (split?.moduleEnds !== undefined && typeof maps.addScripts === 'function') {
    const scripts = maps.addScripts('ios', chunk.code, chunk.map, split.moduleEnds(chunk))
    return { mode: 'split', codes: scripts.map((script: { code: string }) => script.code) }
  }
  return { mode: 'whole', codes: [maps.add(chunk.code, chunk.map)] }
}

function run(codes: string[], id: string) {
  const runtime = new DevRuntime(id)
  ;(runtime as any).hooks = { createModuleHotContext() { return {} }, onModuleCacheRemoval() {} }
  const context = createContext({ __rolldown_runtime__: runtime })
  let index = 0
  try {
    for (const code of codes) { runInContext(code, context); index++ }
    return { ok: true, text: `result=${String((context as any).result)}` }
  } catch (error) {
    return { ok: false, text: `threw at script ${index + 1}/${codes.length}: ${String(error)}` }
  }
}

async function load(name: string, files: Record<string, string>) {
  const directory = await mkdtemp(join(import.meta.dir, `review-${name}-`))
  for (const [file, text] of Object.entries(files)) await writeFile(join(directory, file), text)
  const output = Promise.withResolvers<any>()
  const engine = await dev({
    input: join(directory, 'index.ts'),
    preserveEntrySignatures: false,
    experimental: { devMode: { implement: '', lazy: false } },
  } as any, {
    file: 'app.js', format: 'esm', codeSplitting: false, sourcemap: 'hidden', minify: false, topLevelVar: true,
  } as any, {
    watch: { skipWrite: true },
    onOutput(result: any) {
      if (result instanceof Error) return output.reject(result)
      output.resolve(result.output[0])
    },
  } as any)
  try {
    await engine.run()
    await engine.registerClient(`review-${name}`)
    const chunk = await output.promise
    await Bun.write(join(process.env.EVIDENCE_DIR ?? '/tmp', `${name}.bundle.js`), chunk.code)
    const { mode, codes } = await revisionScripts(directory, chunk)
    const result = run(codes, `review-${name}`)
    console.log(`REVIEW ${name} mode=${mode} scripts=${codes.length} ${result.ok ? 'ok' : 'failed'} ${result.text}`)
    return result
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
}

test('control: an acyclic app loads', async () => {
  const result = await load('acyclic', {
    'c.ts': "export function h() { return 'h-from-c' }\n",
    'index.ts': "import { h } from './c'\nglobalThis.result = h()\n",
  })
  expect(result.text).toBe('result=h-from-c')
}, 30000)

test('an import cycle calling a hoisted function at top level loads', async () => {
  const result = await load('cycle', {
    'a.ts': "import { fromB } from './b'\nexport function g() { return 'g-from-a' }\nexport const a = fromB\n",
    'b.ts': "import { g } from './a'\nexport const fromB = g()\n",
    'index.ts': "import { a } from './a'\nglobalThis.result = a\n",
  })
  expect(result.text).toBe('result=g-from-a')
}, 30000)
