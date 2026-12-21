import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createContext, runInContext } from 'node:vm'
import type { OutputChunk } from 'rolldown'
import { dev } from 'rolldown/experimental'
import { DevRuntime } from 'rolldown/experimental/runtime'
import { SourceMaps } from '../src/sourceMaps'

const evidence = process.env.EVIDENCE_DIR ?? '/tmp'

function makeContext(id: string) {
  const runtime = new DevRuntime(id)
  runtime.hooks = { createModuleHotContext() { return {} }, onModuleCacheRemoval() {} }
  return createContext({ __rolldown_runtime__: runtime })
}

async function bundleAndRun(name: string, files: Record<string, string>) {
  const directory = await mkdtemp(join(import.meta.dir, `review-${name}-`))
  for (const [file, text] of Object.entries(files)) await writeFile(join(directory, file), text)
  const entry = join(directory, 'index.ts')
  const output = Promise.withResolvers<OutputChunk>()
  const engine = await dev({
    input: entry,
    preserveEntrySignatures: false,
    experimental: { devMode: { implement: '', lazy: false } },
  }, {
    file: 'app.js', format: 'esm', codeSplitting: false, sourcemap: 'hidden', minify: false, topLevelVar: true,
  } as any, {
    watch: { skipWrite: true },
    onOutput(result: any) {
      if (result instanceof Error) return output.reject(result)
      output.resolve(result.output[0])
    },
  })
  try {
    await engine.run()
    await engine.registerClient(`review-${name}`)
    const chunk = await output.promise
    await Bun.write(join(evidence, `${name}.bundle.js`), chunk.code)
    const whole = makeContext(`review-${name}`)
    let wholeResult: string
    try { runInContext(chunk.code, whole); wholeResult = `ok result=${String(whole.result)}` } catch (error) { wholeResult = `threw ${String(error)}` }
    console.log(`REVIEW ${name} WHOLE ${wholeResult}`)
    const split = await import('../src/bytecodeCompiler').catch(() => undefined) as any
    const maps = new SourceMaps(directory) as any
    if (split?.moduleEnds === undefined || typeof maps.addScripts !== 'function') {
      console.log(`REVIEW ${name} SPLIT unavailable on this revision`)
      return { wholeResult, splitResult: undefined }
    }
    const scripts = maps.addScripts('ios', chunk.code, chunk.map!, split.moduleEnds(chunk))
    console.log(`REVIEW ${name} SPLIT scripts=${scripts.length}`)
    const context = makeContext(`review-${name}`)
    let splitResult: string
    let index = 0
    try {
      for (const script of scripts) { runInContext(script.code, context); index++ }
      splitResult = `ok result=${String(context.result)}`
    } catch (error) { splitResult = `threw at script ${index}: ${String(error)}` }
    console.log(`REVIEW ${name} SPLIT ${splitResult}`)
    return { wholeResult, splitResult }
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
}

test('review: acyclic control', async () => {
  const result = await bundleAndRun('acyclic', {
    'c.ts': "export function h() { return 'h-from-c' }\n",
    'index.ts': "import { h } from './c'\nglobalThis.result = h()\n",
  })
  expect(result.wholeResult).toBe('ok result=h-from-c')
}, 30000)

test('review: cycle calling a hoisted function at top level', async () => {
  const result = await bundleAndRun('cycle', {
    'a.ts': "import { fromB } from './b'\nexport function g() { return 'g-from-a' }\nexport const a = fromB\n",
    'b.ts': "import { g } from './a'\nexport const fromB = g()\n",
    'index.ts': "import { a } from './a'\nglobalThis.result = a\n",
  })
  expect(result.wholeResult).toBe('ok result=g-from-a')
}, 30000)
