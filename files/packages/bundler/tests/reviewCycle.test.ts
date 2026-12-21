import { afterAll, expect, test } from 'bun:test'
import { appendFile, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createContext, runInContext } from 'node:vm'
import { dev } from 'rolldown/experimental'
import { DevRuntime } from 'rolldown/experimental/runtime'
import { SourceMaps } from '../src/sourceMaps'

const notes: string[] = []
const say = (text: string) => notes.push(text.replace(/[^\x20-\x7E]/g, '?').slice(0, 300))

afterAll(async () => {
  for (const line of notes) console.log(line)
  if (process.env.EVIDENCE_DIR) await appendFile(join(process.env.EVIDENCE_DIR, 'reviewCycle.txt'), notes.join('\n') + '\n')
})

// The scripts this revision's dev server makes the app run: the whole bundle on base, one script per module on head.
async function servedScripts(chunk: any, directory: string): Promise<{ mode: string; codes: string[] }> {
  let split: any
  try { split = await import('../src/bytecodeCompiler') } catch { split = undefined }
  const maps = new SourceMaps(directory) as any
  if (split?.moduleEnds === undefined || typeof maps.addScripts !== 'function') return { mode: 'whole', codes: [chunk.code] }
  const scripts = maps.addScripts('ios', chunk.code, chunk.map, split.moduleEnds(chunk))
  return { mode: 'split', codes: scripts.map((script: { code: string }) => script.code) }
}

async function loadApp(name: string, files: Record<string, string>) {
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
    const { mode, codes } = await servedScripts(chunk, directory)
    say(`REVIEW ${name} mode=${mode} scripts=${codes.length} moduleIds=${chunk.moduleIds.map((id: string) => id.split('/').pop()).join(',')}`)
    const runtime = new DevRuntime(`review-${name}`)
    ;(runtime as any).hooks = { createModuleHotContext() { return {} }, onModuleCacheRemoval() {} }
    const context = createContext({ __rolldown_runtime__: runtime })
    let index = 0
    try {
      for (const code of codes) { runInContext(code, context); index++ }
      const result = `ok result=${String((context as any).result)}`
      say(`REVIEW ${name} ${mode} ${result}`)
      return result
    } catch (error: any) {
      const result = `threw at script ${index + 1}/${codes.length}: ${String(error?.name)}: ${String(error?.message)}`
      say(`REVIEW ${name} ${mode} ${result}`)
      return result
    }
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
}

test('control: an acyclic app loads as the dev server serves it', async () => {
  const result = await loadApp('acyclic', {
    'c.ts': "export function h() { return 'h-from-c' }\n",
    'index.ts': "import { h } from './c'\nglobalThis.result = h()\n",
  })
  expect(result).toBe('ok result=h-from-c')
}, 30000)

test('an import cycle calling a hoisted function at top level loads as the dev server serves it', async () => {
  const result = await loadApp('cycle', {
    'a.ts': "import { fromB } from './b'\nexport function g() { return 'g-from-a' }\nexport const a = fromB\n",
    'b.ts': "import { g } from './a'\nexport const fromB = g()\n",
    'index.ts': "import { a } from './a'\nglobalThis.result = a\n",
  })
  expect(result).toBe('ok result=g-from-a')
}, 30000)
