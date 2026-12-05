import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import ffiConfig from '../ffi.config'

/** Describes a layout provider's WebAssembly build. Paths are relative to the provider package. */
export interface WebLayoutConfig {
  sources: string[]
  includes: string[]
  /** Extra compiler flags for the provider's sources. */
  flags?: string[]
}

const layoutDirectory = resolve(import.meta.dir, '..')
// The renderer binds these through nitroLayout. The browser host supplies the handle conversions itself.
const hostFunctions = new Set(['NLNullNode', 'NLNodeFromHandle'])
const viewFunctions = ['NLDestroy', 'NLSetScale', 'NLMarkDirty', 'NLIsDirty']

function findSysroot(): string {
  const configured = process.env.WASI_SYSROOT
  if (configured !== undefined) return configured
  const candidates = ['/opt/homebrew/share/wasi-sysroot', '/usr/local/share/wasi-sysroot', '/opt/wasi-sdk/share/wasi-sysroot', '/usr/share/wasi-sysroot']
  const sysroot = candidates.find((candidate) => existsSync(candidate))
  if (sysroot !== undefined) return sysroot
  throw new Error('Building the web layout engine requires a WASI sysroot with libc++. Install wasi-libc and wasi-runtimes, or set WASI_SYSROOT.')
}

async function run(command: string[]) {
  const child = Bun.spawn(command, { stdout: 'inherit', stderr: 'inherit' })
  const exitCode = await child.exited
  if (exitCode !== 0) throw new Error(`${command[0]} exited with code ${exitCode}`)
}

/** Compiles a provider and the shared web bindings into `<provider>/web/layout.wasm`. */
export async function buildWebLayout(providerDirectory: string, config: WebLayoutConfig): Promise<string> {
  const compiler = process.env.WASM_CXX ?? 'clang++'
  const sysroot = findSysroot()
  const target = '--target=wasm32-wasip1'
  const common = [target, `--sysroot=${sysroot}`, '-O3', '-DNDEBUG', '-fno-exceptions', '-flto', '-I', join(layoutDirectory, 'include')]
  const providerFlags = config.includes.flatMap((include) => ['-I', resolve(providerDirectory, include)])
  const extraFlags = config.flags ?? []
  const objects = await mkdtemp(join(tmpdir(), 'nitro-layout-web-'))
  try {
    const glue = join(layoutDirectory, 'Sources/NitroLayoutWeb/Web.cpp')
    const units = [glue, ...config.sources.map((source) => resolve(providerDirectory, source))]
    const compilations = units.map(async (unit, index) => {
      const object = join(objects, `${index}-${basename(unit)}.o`)
      const language = unit.endsWith('.c') ? ['-x', 'c', '-std=gnu11'] : ['-std=c++20']
      await run([compiler, ...common, ...providerFlags, ...extraFlags, ...language, '-c', unit, '-o', object])
      return object
    })
    const objectFiles = await Promise.all(compilations)

    const layoutFunctions = ffiConfig.functions.filter((name) => !hostFunctions.has(name))
    const exportedFunctions = [...layoutFunctions, ...viewFunctions]
    const exports = exportedFunctions.map((name) => `-Wl,--export=${name}`)
    const output = join(providerDirectory, 'web/layout.wasm')
    await mkdir(dirname(output), { recursive: true })
    await run([
      compiler, target, `--sysroot=${sysroot}`, '-O3', '-flto', '-mexec-model=reactor', '-fno-exceptions',
      '-Wl,--strip-all', '-Wl,--gc-sections', ...exports, ...objectFiles, '-o', output,
    ])
    return output
  } finally {
    await rm(objects, { recursive: true, force: true })
  }
}
