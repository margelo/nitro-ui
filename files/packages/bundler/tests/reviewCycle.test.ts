import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createContext, runInContext } from 'node:vm'
import { dev } from 'rolldown/experimental'
import { DevRuntime } from 'rolldown/experimental/runtime'
import { SourceMaps } from '../src/sourceMaps'

function run(codes: string[], id: string) {
  const runtime = new DevRuntime(id)
  ;(runtime as any).hooks = { createModuleHotContext() { return {} }, onModuleCacheRemoval() {} }
  const context = createContext({ __rolldown_runtime__: runtime })
  let index = 0
  try {
    for (const code of codes) { runInContext(code, context); index++ }
    return `ok result=${String((context as any).result)}`
  } catch (error) {
    return `threw at script ${index + 1}/${codes.length}: ${String(error)}`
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
    const whole = run([chunk.code], `review-${name}`)
    console.log(`REVIEW ${name} WHOLE ${whole}`)
    let split: any
    try { split = await import('../src/bytecodeCompiler') } catch { split = undefined }
    const maps = new SourceMaps(directory) as any
    if (split?.moduleEnds === undefined || typeof maps.addScripts !== 'function') {
      console.log(`REVIEW ${name} SPLIT absent on this revision, the app runs the whole bundle`)
      return { whole, loaded: whole }
    }
    const scripts = maps.addScripts('ios', chunk.code, chunk.map, split.moduleEnds(chunk))
    const loaded = run(scripts.map((script: { code: string }) => script.code), `review-${name}`)
    console.log(`REVIEW ${name} SPLIT scripts=${scripts.length} ${loaded}`)
    return { whole, loaded }
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
}

test('control: an acyclic app loads the same way the revision loads it', async () => {
  const { whole, loaded } = await load('acyclic', {
    'c.ts': "export function h() { return 'h-from-c' }\n",
    'index.ts': "import { h } from './c'\nglobalThis.result = h()\n",
  })
  expect(whole).toBe('ok result=h-from-c')
  expect(loaded).toBe('ok result=h-from-c')
}, 60000)

test('an import cycle calling a hoisted function at top level loads the same way the revision loads it', async () => {
  const { whole, loaded } = await load('cycle', {
    'a.ts': "import { fromB } from './b'\nexport function g() { return 'g-from-a' }\nexport const a = fromB\n",
    'b.ts': "import { g } from './a'\nexport const fromB = g()\n",
    'index.ts': "import { a } from './a'\nglobalThis.result = a\n",
  })
  expect(whole).toBe('ok result=g-from-a')
  expect(loaded).toBe('ok result=g-from-a')
}, 60000)
