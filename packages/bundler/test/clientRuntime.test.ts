import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'rolldown'
import { clientRuntime, runtimeStub } from '../src/clientRuntime'

async function withDirectory<T>(use: (directory: string) => Promise<T>): Promise<T> {
  const directory = await mkdtemp(join(tmpdir(), 'nitro-client-runtime-test-'))
  try {
    return await use(directory)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

/** Bundles an app like the dev server does, with the runtime resolved to the stub, and returns its code. */
async function bundleApp(directory: string, app: string, runtimeEntry?: string): Promise<string> {
  const input = join(directory, 'app.ts')
  await writeFile(input, app)
  const result = await build({
    input: input,
    plugins: [clientRuntime(runtimeEntry)],
    write: false,
    output: { format: 'iife', name: 'App' },
    onLog(level, log, handler) {
      handler(log.code === 'MISSING_EXPORT' ? 'error' : level, log)
    },
  })
  return result.output[0].code
}

test('the stub takes each named export from the client\'s runtime', () => {
  expect(runtimeStub("import './installGlobals'\nexport { ignoreAllLogs, ignoreLogs } from './devLogFilter'\n")).toBe(
    'const runtime = globalThis.__nitroUIRuntime\nexport const { ignoreAllLogs, ignoreLogs } = runtime\n',
  )
})

test('the stub leaves out type exports and keeps a default export', () => {
  const stub = runtimeStub("export type { Options } from './a'\nexport { type B, c } from './b'\nexport const d = 1\nexport default d\n")
  expect(stub).toBe('const runtime = globalThis.__nitroUIRuntime\nexport const { c, d } = runtime\nexport default runtime.default\n')
})

test('the stub exports nothing for a runtime without exports', () => {
  expect(runtimeStub("import './installGlobals'\n")).toBe('const runtime = globalThis.__nitroUIRuntime\n')
})

test('a runtime that re-exports a module with export * is refused', () => {
  expect(() => runtimeStub("export * from './devLogFilter'\n")).toThrow('must name each export')
})

test('app.js calls reach the dev client\'s copy of nitro-ui-runtime', async () => {
  await withDirectory(async (directory) => {
    const code = await bundleApp(directory, "import { ignoreLogs, ignoreAllLogs } from 'nitro-ui-runtime'\nignoreLogs(['a'])\nignoreAllLogs(false)\n")
    const calls: string[] = []
    const clientRuntimeCopy = {
      ignoreLogs: (patterns: string[]) => calls.push(`ignoreLogs ${patterns.join()}`),
      ignoreAllLogs: (ignore: boolean) => calls.push(`ignoreAllLogs ${ignore}`),
    }
    new Function('globalThis', code)({ __nitroUIRuntime: clientRuntimeCopy })
    expect(calls).toEqual(['ignoreLogs a', 'ignoreAllLogs false'])
  })
})

test('every export of nitro-ui-runtime can be imported in app.js', async () => {
  const runtimeEntry = Bun.resolveSync('nitro-ui-runtime', import.meta.dir)
  const { exports } = new Bun.Transpiler({ loader: 'ts' }).scan(await Bun.file(runtimeEntry).text())
  expect(exports.length).toBeGreaterThan(0)
  await withDirectory(async (directory) => {
    const app = `import { ${exports.join(', ')} } from 'nitro-ui-runtime'\nexport const imported = [${exports.join(', ')}]\n`
    expect(await bundleApp(directory, app)).toContain('__nitroUIRuntime')
  })
})

test('the stub follows the runtime entry when it changes', async () => {
  await withDirectory(async (directory) => {
    const runtimeEntry = join(directory, 'runtime.ts')
    await writeFile(runtimeEntry, 'export const first = 1\n')
    await bundleApp(directory, "import { first } from 'nitro-ui-runtime'\nfirst\n", runtimeEntry)
    await writeFile(runtimeEntry, 'export const first = 1\nexport const second = 2\n')
    await bundleApp(directory, "import { second } from 'nitro-ui-runtime'\nsecond\n", runtimeEntry)
  })
})

test('importing a name the runtime does not export fails the build', async () => {
  await withDirectory(async (directory) => {
    const runtimeEntry = join(directory, 'runtime.ts')
    await writeFile(runtimeEntry, 'export const first = 1\n')
    await expect(bundleApp(directory, "import { missing } from 'nitro-ui-runtime'\nmissing\n", runtimeEntry)).rejects.toThrow()
  })
})
