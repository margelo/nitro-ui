import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createContext, runInContext, runInNewContext } from 'node:vm'
import type { BundleError, OutputChunk } from 'rolldown'
import { dev } from 'rolldown/experimental'
import { DevRuntime } from 'rolldown/experimental/runtime'
import { bundle } from '../src/bundle'
import { moduleEnds } from '../src/bytecodeCompiler'
import { refreshPlugin } from '../src/refreshPlugin'
import { SourceMaps } from '../src/sourceMaps'

function errorStack(probe: () => void) {
  try { probe() } catch (error) {
    if (error instanceof Error) return error.stack!
    // Errors created in another VM context have a different Error constructor.
    if (typeof error === 'object' && error != null && 'stack' in error) return String(error.stack)
    throw error
  }
  throw new Error('Expected the fixture to throw')
}

test('maps initial bundles and HMR patches to their own original TS source', async () => {
  const directory = await mkdtemp(join(import.meta.dir, 'source-maps-'))
  const entry = join(directory, 'App.tsx')
  const source = `/* multiline\n   comment */\nexport function App(): never { const View = 'View'; <View />;\n  throw new Error('before')\n}\nglobalThis.probe = App\n`
  await writeFile(entry, source)
  const maps = new SourceMaps(directory)
  const output = Promise.withResolvers<string>()
  const patch = Promise.withResolvers<{ code: string; changedIds: string[]; filename: string }>()
  const engine = await dev({
    input: entry,
    plugins: [refreshPlugin, {
      name: 'test-jsx-runtime',
      resolveId(id) { return id === 'react/jsx-dev-runtime' ? '\0test-jsx' : null },
      load(id) { return id === '\0test-jsx' ? 'export const jsxDEV = () => null' : null },
    }],
    preserveEntrySignatures: false,
    experimental: { devMode: { implement: '', lazy: false } },
  }, {
    file: 'app.js', format: 'esm', codeSplitting: false, sourcemap: 'hidden',
  }, {
    watch: { skipWrite: true, watcher: { usePolling: true, pollInterval: 50 } },
    onOutput(result) {
      if (result instanceof Error) return output.reject(result)
      const chunk = result.output[0]
      output.resolve(maps.add(chunk.code, chunk.map!))
    },
    onHmrUpdates(result) {
      if (result instanceof Error) return patch.reject(result)
      for (const { update } of result.updates) {
        if (update.type === 'Patch') patch.resolve({ ...update, code: maps.add(update.code, update.sourcemap!) })
      }
    },
  })
  try {
    await engine.run()
    await engine.registerClient('source-map-test')
    const runtime = new DevRuntime('source-map-test')
    runtime.hooks = { createModuleHotContext() { return {} }, onModuleCacheRemoval() {} }
    const context = {
      __rolldown_runtime__: runtime,
      __reactRefresh: { register() {}, createSignatureFunctionForTransform: () => (value: unknown) => value },
      probe() {},
    }
    const initial = await output.promise
    runInNewContext(initial, context)
    await engine.notifyPayloadDelivered('app.js')
    const stack = errorStack(context.probe)
    const result = await maps.symbolicate(stack)
    expect(result.source?.fileName).toBe('App.tsx')
    expect(result.source?.line).toBe(4)
    expect(result.source?.column).toBe(13)
    expect(result.source?.code).toContain("throw new Error('before')")
    expect(result.source?.tokens.flat().map((token) => token.text).join('')).toContain("throw new Error('before')")
    expect(new Set(result.source?.tokens.flat().map((token) => token.light)).size).toBeGreaterThan(2)
    expect(result.message).toContain('App.tsx:4:')
    expect(result.message).not.toContain('nitro:///')

    await writeFile(entry, source.replace("throw new Error('before')", "\n  throw new Error('after')"))
    const update = await patch.promise
    runInNewContext(update.code, context)
    for (const id of update.changedIds) runtime.removeModuleCache(id)
    for (const id of update.changedIds) runtime.initModule(id)
    const changed = await maps.symbolicate(errorStack(context.probe))
    expect(changed.source?.line).toBe(5)
    expect(changed.source?.code).toContain("throw new Error('after')")
    expect((await maps.symbolicate(stack)).source?.code).toContain("throw new Error('before')")
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
}, 15000)

test('maps a bundle that runs as one script per module', async () => {
  const directory = await mkdtemp(join(import.meta.dir, 'source-maps-'))
  const entry = join(directory, 'index.ts')
  await writeFile(join(directory, 'greeting.ts'), "export const greeting = 'hello'\n")
  await writeFile(join(directory, 'App.ts'), "import { greeting } from './greeting'\n\nexport function App() {\n  throw new Error(greeting)\n}\n")
  await writeFile(entry, "import { App } from './App'\nglobalThis.probe = App\n")
  const maps = new SourceMaps(directory)
  const output = Promise.withResolvers<OutputChunk>()
  const engine = await dev({
    input: entry,
    preserveEntrySignatures: false,
    experimental: { devMode: { implement: '', lazy: false } },
  }, {
    file: 'app.js', format: 'esm', codeSplitting: false, sourcemap: 'hidden', minify: false,
  }, {
    watch: { skipWrite: true },
    onOutput(result) {
      if (result instanceof Error) return output.reject(result)
      output.resolve(result.output[0])
    },
  })
  try {
    await engine.run()
    await engine.registerClient('module-scripts-test')
    const runtime = new DevRuntime('module-scripts-test')
    runtime.hooks = { createModuleHotContext() { return {} }, onModuleCacheRemoval() {} }
    const context = createContext({ __rolldown_runtime__: runtime, probe() {} })
    const chunk = await output.promise
    const scripts = maps.addScripts('ios', chunk.code, chunk.map!, moduleEnds(chunk), 'compiler')
    // Rolldown's runtime is a module too.
    expect(scripts.length).toBe(4)
    for (const script of scripts) runInContext(script.code, context)
    const result = await maps.symbolicate(errorStack(context.probe))
    expect(result.source?.fileName).toBe('App.ts')
    expect(result.source?.line).toBe(4)
    expect(result.source?.column).toBe(13)
    expect(result.message).not.toContain('nitro:///')
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
}, 15000)

test('runs an entry that another module imports when it runs as one script per module', async () => {
  const directory = await mkdtemp(join(import.meta.dir, 'source-maps-'))
  const entry = join(directory, 'index.ts')
  // The import back to the entry makes Rolldown call the entry after the last module.
  await writeFile(join(directory, 'dependency.ts'), "const entry = require('./index')\nexport function run() { return entry.compute() }\n")
  await writeFile(entry, "import { run } from './dependency'\nexport function compute() { return 'done' }\nglobalThis.probe = run()\n")
  const maps = new SourceMaps(directory)
  const output = Promise.withResolvers<OutputChunk>()
  const engine = await dev({
    input: entry,
    preserveEntrySignatures: false,
    experimental: { devMode: { implement: '', lazy: false } },
  }, {
    file: 'app.js', format: 'esm', codeSplitting: false, sourcemap: 'hidden', minify: false,
  }, {
    watch: { skipWrite: true },
    onOutput(result) {
      if (result instanceof Error) return output.reject(result)
      output.resolve(result.output[0])
    },
  })
  try {
    await engine.run()
    await engine.registerClient('wrapped-entry-test')
    const runtime = new DevRuntime('wrapped-entry-test')
    runtime.hooks = { createModuleHotContext() { return {} }, onModuleCacheRemoval() {} }
    const context = createContext({ __rolldown_runtime__: runtime })
    const chunk = await output.promise
    const scripts = maps.addScripts('ios', chunk.code, chunk.map!, moduleEnds(chunk), 'compiler')
    for (const script of scripts) runInContext(script.code, context)
    expect(context.probe).toBe('done')
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
}, 15000)

test('gives scripts new IDs when the compiler changes', () => {
  const maps = new SourceMaps('/app')
  const map = { version: 3, names: [], sources: ['/app/App.ts'], sourcesContent: ['const value = 1'], mappings: 'AAAA' }
  const ids = (compilerID: string) => maps.addScripts('ios', 'const value = 1', map, [15], compilerID).map((script) => script.id)
  expect(ids('old')).toEqual(ids('old'))
  expect(ids('new')).not.toEqual(ids('old'))
})

test('keeps errors without known mappings readable', async () => {
  const maps = new SourceMaps('/app')
  const message = 'Error: offline\n    at load (nitro:///missing.js:12:5)\n    at native (native)'
  const result = await maps.symbolicate(message)
  expect(result.message).toBe(message)
  expect(result.source).toBeNull()
  expect(result.frames[0]?.internal).toBe(true)
  expect(result.frames[0]?.editorLocation).toBeNull()
})

test('reuses identical mappings and bounds old versions', async () => {
  const maps = new SourceMaps('/app')
  const map = {
    version: 3, names: [], sources: ['/app/App.ts'], sourcesContent: ['throw new Error()'], mappings: 'AAAA',
  }
  const first = maps.add('throw new Error()', map).split('sourceURL=')[1]!
  expect(maps.add('throw new Error()', map).split('sourceURL=')[1]).toBe(first)
  for (let i = 0; i < 256; i++) maps.add(`// version ${i}`, map)
  expect((await maps.symbolicate(`Error\n    at app (${first}:1:1)`)).source).toBeNull()
  const latest = maps.add('// version 255', map).split('sourceURL=')[1]
  expect((await maps.symbolicate(`Error\n    at app (${latest}:1:1)`)).source?.fileName).toBe('App.ts')
})

test('does not map generated code across an unmapped segment', async () => {
  const maps = new SourceMaps('/app')
  const script = maps.add('', {
    version: 3, names: [], sources: ['/app/App.ts'], sourcesContent: ['const value = 1'],
    mappings: 'AAAA,K,CAAA;AAAA',
  })
  const url = script.split('sourceURL=')[1]

  expect((await maps.symbolicate(`Error\n    at app (${url}:1:5)`)).source?.fileName).toBe('App.ts')
  expect((await maps.symbolicate(`Error\n    at generated (${url}:1:6)`)).source).toBeNull()
  expect((await maps.symbolicate(`Error\n    at app (${url}:1:7)`)).source?.fileName).toBe('App.ts')
  expect((await maps.symbolicate(`Error\n    at app (${url}:2:1)`)).source?.fileName).toBe('App.ts')
})

test('shows compiler errors at their original source location', async () => {
  const directory = await mkdtemp(join(import.meta.dir, 'source-maps-'))
  const entry = join(directory, 'Broken.tsx')
  await writeFile(entry, 'export function App() {\n  return <View\n}\n')
  const maps = new SourceMaps(directory)
  const failure = Promise.withResolvers<Error>()
  const engine = await dev({ input: entry, plugins: [refreshPlugin] }, {}, {
    watch: { enabled: false, skipWrite: true },
    onOutput(result) { if (result instanceof Error) failure.resolve(result) },
  })
  try {
    await engine.run()
    const message = await maps.buildError(await failure.promise)
    const result = await maps.symbolicate(message)
    expect(result.source?.fileName).toBe('Broken.tsx')
    expect(result.source?.line).toBe(3)
    expect(result.source?.column).toBe(1)
    expect(result.source?.tokens.length).toBeGreaterThan(0)
    expect(result.message).toContain('Unexpected token')
    expect(result.message).not.toContain('\u001b')
  } finally {
    await engine.close()
    await rm(directory, { recursive: true, force: true })
  }
})

test('points an unresolved import at its line in a file the React Compiler changed', async () => {
  const directory = await mkdtemp(join(import.meta.dir, 'unresolved-import-'))
  const file = join(directory, 'Counter.tsx')
  await writeFile(file, [
    "import { useState } from 'react'",
    "const label = 'node:fs'",
    "import { readFile } from 'node:fs'",
    'export function Counter({ step }: { step: number }) {',
    '  const [count, setCount] = useState(0)',
    '  return <button onClick={() => setCount(count + step)}>{label + String(readFile)}</button>',
    '}',
  ].join('\n'))
  const maps = new SourceMaps(directory)
  try {
    const build = bundle(file, undefined, { platform: 'ios' })
    const error = await build.then(() => undefined, (error: BundleError) => error)
    if (error === undefined) throw new Error('Expected the build to fail.')
    // Without this the test would pass even if the compiler left the import where it was.
    expect(error.errors?.[0]?.loc?.line).not.toBe(3)
    const result = await maps.symbolicate(await maps.buildError(error))
    expect(result.message).toContain("Could not resolve 'node:fs'")
    expect(result.source).toMatchObject({ fileName: 'Counter.tsx', line: 3, column: 26 })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('keeps compiler diagnostics when the source file is virtual', async () => {
  const maps = new SourceMaps('/app')
  const error = Object.assign(new Error('Could not parse virtual module'), {
    errors: [{ message: 'Unexpected token', loc: { file: '\0virtual', line: 1, column: 0 } }],
  })
  expect(await maps.buildError(error)).toBe('Unexpected token')
})

test('exposes only mapped editor locations', async () => {
  const maps = new SourceMaps('/app')
  const source = '      function demo() {\n        // a comment\n        console.warn("demo")\n        return 1\n      }'
  const script = maps.add('', {
    version: 3, names: [], sources: ['/app/src/App.tsx'], sourcesContent: [source],
    mappings: 'AAEQ',
  })
  const url = script.split('sourceURL=')[1]
  const result = await maps.symbolicate(`Warning: demo\n    at demo (${url}:1:1)\n    at log (/device/Containers/Bundle/app/main.js:12:2)`)
  expect(result.source?.line).toBe(3)
  expect(result.source?.column).toBe(9)
  expect(maps.editorFile(result.source!.editorLocation)).toBe('/app/src/App.tsx:3:9')
  expect(maps.editorFile('/etc/passwd')).toBeUndefined()
  expect(result.frames[0]?.internal).toBe(false)
  expect(result.frames[1]?.internal).toBe(true)
  expect(result.frames[1]?.file).toBe('main.js')
})
