import { mkdtemp, rm, writeFile, appendFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createContext, runInContext } from 'node:vm'
import { dev } from 'rolldown/experimental'
import { DevRuntime } from 'rolldown/experimental/runtime'
import { SourceMaps } from './src/sourceMaps'

const lines: string[] = []
const say = (text: string) => { const clean = text.replace(/[^\x20-\x7E]/g, '?').slice(0, 300); lines.push(clean); console.log(clean) }
let failures = 0
let passes = 0
function check(name: string, condition: boolean, detail: string) {
  if (condition) { passes++; say(`ASSERT PASS ${name}: ${detail}`) } else { failures++; say(`ASSERT FAIL ${name}: ${detail}`) }
}

type Run = { ok: true; result: string } | { ok: false; index: number; total: number; name: string; message: string }

function run(codes: string[], id: string): Run {
  const runtime = new DevRuntime(id)
  ;(runtime as any).hooks = { createModuleHotContext() { return {} }, onModuleCacheRemoval() {} }
  const context = createContext({ __rolldown_runtime__: runtime })
  let index = 0
  try {
    for (const code of codes) { runInContext(code, context); index++ }
    return { ok: true, result: String((context as any).result) }
  } catch (error) {
    return { ok: false, index: index + 1, total: codes.length, name: String((error as any)?.name), message: String((error as any)?.message) }
  }
}
const show = (r: Run) => r.ok ? `ok result=${r.result}` : `threw at script ${r.index}/${r.total}: ${r.name}: ${r.message}`

async function load(name: string, files: Record<string, string>, expected: string, expectSplitThrows: boolean) {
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
    const whole = run([chunk.code], `review-${name}`)
    say(`REVIEW ${name} WHOLE ${show(whole)}`)
    check(`${name} whole bundle`, whole.ok && whole.result === expected, `expected ${expected}, got ${show(whole)}`)
    let split: any
    try { split = await import('./src/bytecodeCompiler') } catch { split = undefined }
    const maps = new SourceMaps(directory) as any
    if (split?.moduleEnds === undefined || typeof maps.addScripts !== 'function') {
      say(`REVIEW ${name} SPLIT absent on this revision (base serves the whole bundle)`)
      return
    }
    const scripts = maps.addScripts('ios', chunk.code, chunk.map, split.moduleEnds(chunk))
    say(`REVIEW ${name} moduleIds=${chunk.moduleIds.map((id: string) => id.split('/').pop()).join(',')}`)
    const parts = run(scripts.map((s: { code: string }) => s.code), `review-${name}`)
    say(`REVIEW ${name} SPLIT scripts=${scripts.length} ${show(parts)}`)
    if (expectSplitThrows) {
      check(`${name} split scripts throw ReferenceError`, parts.ok === false && parts.name === 'ReferenceError', show(parts))
    } else {
      check(`${name} split matches whole`, parts.ok && whole.ok && parts.result === whole.result, show(parts))
    }
  } catch (error) {
    failures++
    say(`ASSERT FAIL ${name} setup: ${String(error)}`)
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
}

await load('acyclic', {
  'c.ts': "export function h() { return 'h-from-c' }\n",
  'index.ts': "import { h } from './c'\nglobalThis.result = h()\n",
}, 'h-from-c', false)
await load('cycle', {
  'a.ts': "import { fromB } from './b'\nexport function g() { return 'g-from-a' }\nexport const a = fromB\n",
  'b.ts': "import { g } from './a'\nexport const fromB = g()\n",
  'index.ts': "import { a } from './a'\nglobalThis.result = a\n",
}, 'g-from-a', true)
say(`ASSERT SUMMARY passed=${passes} failed=${failures}`)
if (process.env.EVIDENCE_DIR) await appendFile(join(process.env.EVIDENCE_DIR, 'reviewCycleAssert.txt'), lines.join('\n') + '\n')
process.exit(failures === 0 ? 0 : 1)
