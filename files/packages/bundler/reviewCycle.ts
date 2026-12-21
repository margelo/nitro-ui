import { mkdtemp, rm, writeFile, appendFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createContext, runInContext } from 'node:vm'
import { dev } from 'rolldown/experimental'
import { DevRuntime } from 'rolldown/experimental/runtime'
import { SourceMaps } from './src/sourceMaps'

const lines: string[] = []
const say = (text: string) => { const clean = text.replace(/[^\x20-\x7E]/g, '?').slice(0, 300); lines.push(clean); console.log(clean) }

function run(codes: string[], id: string) {
  const runtime = new DevRuntime(id)
  ;(runtime as any).hooks = { createModuleHotContext() { return {} }, onModuleCacheRemoval() {} }
  const context = createContext({ __rolldown_runtime__: runtime })
  let index = 0
  try {
    for (const code of codes) { runInContext(code, context); index++ }
    return `ok result=${String((context as any).result)}`
  } catch (error) {
    return `threw at script ${index + 1}/${codes.length}: ${String((error as any)?.name)}: ${String((error as any)?.message)}`
  }
}

async function load(name: string, files: Record<string, string>) {
  const directory = await mkdtemp(join(import.meta.dir, `review-${name}-`))
  for (const [file, text] of Object.entries(files)) await writeFile(join(directory, file), text)
  let resolve!: (chunk: any) => void
  let reject!: (error: unknown) => void
  const output = new Promise<any>((res, rej) => { resolve = res; reject = rej })
  const engine = await dev({
    input: join(directory, 'index.ts'),
    preserveEntrySignatures: false,
    experimental: { devMode: { implement: '', lazy: false } },
  } as any, {
    file: 'app.js', format: 'esm', codeSplitting: false, sourcemap: 'hidden', minify: false, topLevelVar: true,
  } as any, {
    watch: { skipWrite: true },
    onOutput(result: any) {
      if (result instanceof Error) return reject(result)
      resolve(result.output[0])
    },
  } as any)
  try {
    await engine.run()
    await engine.registerClient(`review-${name}`)
    const chunk = await output
    say(`REVIEW ${name} WHOLE ${run([chunk.code], `review-${name}`)}`)
    let split: any
    try { split = await import('./src/bytecodeCompiler') } catch (error) { say(`REVIEW import bytecodeCompiler failed ${String(error)}`) }
    const maps = new SourceMaps(directory) as any
    if (split?.moduleEnds === undefined || typeof maps.addScripts !== 'function') {
      say(`REVIEW ${name} SPLIT absent on this revision`)
      return
    }
    const scripts = maps.addScripts('ios', chunk.code, chunk.map, split.moduleEnds(chunk))
    say(`REVIEW ${name} moduleIds=${chunk.moduleIds.map((id: string) => id.split('/').pop()).join(',')}`)
    for (const [i, s] of scripts.entries()) say(`REVIEW ${name} script${i + 1} ${s.code.split('\n').filter((l: string) => l.trim() !== '').slice(0, 6).join(' | ')}`)
    say(`REVIEW ${name} SPLIT scripts=${scripts.length} ${run(scripts.map((s: { code: string }) => s.code), `review-${name}`)}`)
  } catch (error) {
    say(`REVIEW ${name} ERROR ${String(error)}`)
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
}

await load('acyclic', {
  'c.ts': "export function h() { return 'h-from-c' }\n",
  'index.ts': "import { h } from './c'\nglobalThis.result = h()\n",
})
await load('cycle', {
  'a.ts': "import { fromB } from './b'\nexport function g() { return 'g-from-a' }\nexport const a = fromB\n",
  'b.ts': "import { g } from './a'\nexport const fromB = g()\n",
  'index.ts': "import { a } from './a'\nglobalThis.result = a\n",
})
if (process.env.EVIDENCE_DIR) await appendFile(join(process.env.EVIDENCE_DIR, 'reviewCycle.txt'), lines.join('\n') + '\n')
say('REVIEW done')
process.exit(0)
