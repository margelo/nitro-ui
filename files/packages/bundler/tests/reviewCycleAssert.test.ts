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

function run(codes: string[], id: string) {
  const context = makeContext(id)
  let index = 0
  try {
    for (const code of codes) { runInContext(code, context); index++ }
    return `ok result=${String(context.result)}`
  } catch (error) {
    return `threw at script ${index}: ${String(error)}`
  }
}

async function build(name: string, files: Record<string, string>) {
  const directory = await mkdtemp(join(import.meta.dir, `review-${name}-`))
  for (const [file, text] of Object.entries(files)) await writeFile(join(directory, file), text)
  const output = Promise.withResolvers<OutputChunk>()
  const engine = await dev({
    input: join(directory, 'index.ts'),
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
    const whole = run([chunk.code], `review-${name}`)
    console.log(`REVIEW ${name} WHOLE ${whole}`)
    const split = await import('../src/bytecodeCompiler').catch((error) => { console.log(`REVIEW import failed ${String(error)}`); return undefined }) as any
    const maps = new SourceMaps(directory) as any
    let splitResult: string | undefined
    if (split?.moduleEnds !== undefined && typeof maps.addScripts === 'function') {
      const scripts = maps.addScripts('ios', chunk.code, chunk.map!, split.moduleEnds(chunk))
      splitResult = run(scripts.map((script: { code: string }) => script.code), `review-${name}`)
      console.log(`REVIEW ${name} SPLIT scripts=${scripts.length} ${splitResult}`)
    } else {
      console.log(`REVIEW ${name} SPLIT not present: this revision serves the bundle as one script`)
    }
    return { whole, splitResult }
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
}

const acyclic = {
  'c.ts': "export function h() { return 'h-from-c' }\n",
  'index.ts': "import { h } from './c'\nglobalThis.result = h()\n",
}
const cycle = {
  'a.ts': "import { fromB } from './b'\nexport function g() { return 'g-from-a' }\nexport const a = fromB\n",
  'b.ts': "import { g } from './a'\nexport const fromB = g()\n",
  'index.ts': "import { a } from './a'\nglobalThis.result = a\n",
}

test('control: acyclic app runs the same as one script and as module scripts', async () => {
  const { whole, splitResult } = await build('acyclic', acyclic)
  expect(whole).toBe('ok result=h-from-c')
  if (splitResult !== undefined) expect(splitResult).toBe(whole)
  console.log('REVIEW ASSERT acyclic checked')
}, 30000)

test('cycle: app with a hoisted function used at top level runs the same as module scripts', async () => {
  const { whole, splitResult } = await build('cycle', cycle)
  expect(whole).toBe('ok result=g-from-a')
  if (splitResult !== undefined) expect(splitResult).toBe(whole)
  console.log('REVIEW ASSERT cycle checked')
}, 30000)
