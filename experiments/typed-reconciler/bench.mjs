// Build and time reconciler variants the way a release build runs them: the reconciler as a native
// Static Hermes unit, the app as untyped bytecode, both in one Hermes runtime.
//
//   HERMES_BUILD=<cmake build dir> node bench.mjs [--variants 00,01] [--configs untyped,typed] [--runs 5] [--scale 1]
//                                                  [--device android] [--cpus c0]
//
// --device android cross-compiles with the NDK, pushes the binaries to the connected device with adb and
// runs them there, pinned to the cores in the --cpus mask (taskset syntax, default c0: cores 6 and 7).
//
// A config is a base and optional flags, joined by `+`:
//   untyped, typed                     the reconciler compiled by shermes to C, without or with types
//   bytecode-untyped, bytecode-typed   the reconciler compiled by hermesc instead
//   +patched                           compile and link against the patched Hermes (HERMES_PATCHED_BUILD)
//   +vm=NAME                           the same with another Hermes build: HERMES_<NAME>_BUILD, or
//                                      HERMES_ANDROID_<NAME>_BUILD on a device, headers from HERMES_<NAME>_SRC
//                                      (default: the patched source)
//   +--option=value                    pass an option to the host, for example +--gc-occupancy=0.75
//   +native-app                        compile the app with shermes as well, instead of to bytecode
//   +plain-exports                     export the reconciler's functions as plain properties instead of getters
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hermesTypes } from './hermesTypes.mjs'
import { build } from './rolldown.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
function required(name) {
  const value = process.env[name]
  if (value === undefined) throw new Error(`Set ${name}. See README.md.`)
  return value
}
// The compilers run on this machine and always come from the stock build: the patches change the VM and
// its C header, not the compilers.
const compilers = required('HERMES_BUILD')
const hermesSource = process.env.HERMES_SRC ?? join(here, '../../packages/nitro-hermes/hermes')

function option(name, fallback) {
  const at = process.argv.indexOf(`--${name}`)
  return at < 0 ? fallback : process.argv[at + 1]
}
const allVariants = readdirSync(join(here, 'variants')).sort()
const variants = option('variants', allVariants.join(',')).split(',').map((prefix) => {
  const match = allVariants.find((name) => name.startsWith(prefix))
  if (match === undefined) throw new Error(`No variant starts with ${prefix}`)
  return match
})
const configs = option('configs', 'untyped,typed').split(',')
const runs = Number(option('runs', '5'))
const scale = option('scale', '1')

// Same flags as packages/bundler/src/release.ts.
const compilerFlags = ['-O', '-g0', '-Xes6-block-scoping', '-Xasync-generators']
const typedFlags = ['-typed', '-parse-flow']
const hermesc = join(compilers, 'bin/hermesc')
const shermes = join(compilers, 'bin/shermes')

const android = option('device', 'mac') === 'android'
const cpus = option('cpus', 'c0')
const deviceDirectory = '/data/local/tmp/typed-reconciler'
const ndkBin = android ? join(required('ANDROID_NDK_HOME'), 'toolchains/llvm/prebuilt/darwin-x86_64/bin') : undefined

/** Where the VM library and headers for a config come from: build-hermes.sh puts a patched source next to its build. */
function hermes(name) {
  if (name === undefined) return { build: required(`HERMES${android ? '_ANDROID' : ''}_BUILD`), source: hermesSource }
  const build = required(`HERMES${android ? '_ANDROID' : ''}_${name}_BUILD`)
  return { build: build, source: process.env[`HERMES_${name}_SRC`] ?? process.env.HERMES_PATCHED_SRC ?? join(build, 'source') }
}

function toolchain({ build, source }) {
  const includes = [`-I${join(build, 'lib/config')}`, `-I${join(source, 'include')}`]
  const target = android ? ['--target=aarch64-linux-android26'] : []
  return {
    cc: android ? join(ndkBin, 'clang') : 'cc',
    cxx: android ? join(ndkBin, 'clang++') : 'clang++',
    unitFlags: [...target, '-c', '-O2', ...includes, '-DNDEBUG', '-fno-strict-aliasing', '-fno-strict-overflow'],
    hostFlags: [...target, '-std=c++17', '-O2', `-I${join(source, 'API')}`, `-I${join(source, 'API/jsi')}`, `-I${join(source, 'public')}`, ...includes, join(here, 'host.cpp')],
    libraries: [
      join(build, 'lib/libhermesvm_a.a'),
      join(build, 'jsi/libjsi.a'),
      // -no_deduplicate keeps every function's name, so profiles stay readable.
      ...(android ? ['-static-libstdc++', '-llog'] : ['-framework', 'CoreFoundation', '-framework', 'Foundation', '-Wl,-no_deduplicate']),
    ],
  }
}

function run(command, args) {
  const execute = () => execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 })
  if (command !== 'adb') return execute()
  // The USB connection can drop for a moment, for example when another process restarts the adb server.
  for (let attempt = 0; ; attempt++) {
    try {
      return execute()
    } catch (error) {
      if (attempt === 5 || !String(error.stderr).includes('no devices')) throw error
      execFileSync('adb', ['wait-for-device'], { timeout: 60000 })
    }
  }
}

/** Bundle the app with one reconciler variant: the reconciler in its own chunk, like the static framework. */
async function bundle(variant, typed, plainExports, directory) {
  const reconciler = join(here, 'variants', variant, 'index.ts')
  const result = await build({
    input: join(here, 'app/main.js'),
    write: false,
    platform: 'neutral',
    logLevel: 'silent',
    plugins: [
      { name: 'reconciler-variant', resolveId: (source) => (source === '#reconciler' ? reconciler : null) },
      typed ? hermesTypes({ include: { test: (id) => id === reconciler } }) : null,
    ],
    output: {
      format: 'cjs',
      entryFileNames: 'app.js',
      chunkFileNames: '[name].js',
      codeSplitting: { groups: [{ name: 'reconciler', test: (id) => id === reconciler }] },
      minifyInternalExports: false,
    },
  })
  const chunks = result.output.filter((output) => output.type === 'chunk')
  const factory = (chunk) => `${JSON.stringify(`./${chunk.fileName}`)}: function (require, module, exports) {\n${chunk.code}\n}`
  const reconcilerChunks = chunks.filter((chunk) => !chunk.isEntry).map((chunk) => ({ fileName: chunk.fileName, code: chunk.code, exports: chunk.exports }))
  if (plainExports) {
    // Rolldown exports every binding of a CommonJS chunk through a getter, so each `reconciler.jsx(...)` in
    // the app is an uncached property lookup plus a call of the getter. These exports are never reassigned.
    const getter = /(?:globalThis\.)?Object\.defineProperty\(exports, "(\w+)", \{\s*enumerable: true,\s*get: function\s*\(\) \{\s*return ([\w$]+);\s*\}\s*\}\);/g
    for (const chunk of reconcilerChunks) {
      const exported = chunk.code.match(getter)
      if (exported === null || exported.length !== chunk.exports.length) throw new Error('Could not rewrite every export getter')
      chunk.code = chunk.code.replace(getter, 'exports.$1 = $2;')
    }
  }
  const appChunks = chunks.filter((chunk) => chunk.isEntry)
  writeFileSync(join(directory, 'reconciler.js'), `globalThis.__reconcilerChunks = {${reconcilerChunks.map(factory).join(',\n')}};\n`)
  writeFileSync(join(directory, 'app.js'), `(function () {
  const factories = Object.assign({}, globalThis.__reconcilerChunks, {${appChunks.map(factory).join(',\n')}})
  const cache = {}
  function require(id) {
    if (cache[id]) return cache[id].exports
    const module = cache[id] = { exports: {} }
    factories[id](require, module, module.exports)
    return module.exports
  }
  require('./app.js')
})();\n`)
}

/** Build one configuration and return the command that runs it. */
async function prepare(variant, config) {
  const [base, ...flags] = config.split('+')
  const hostOptions = flags.filter((flag) => flag.startsWith('--'))
  const vm = flags.find((flag) => flag === 'patched' || flag.startsWith('vm='))
  const unknown = flags.find((flag) => !['patched', 'native-app', 'plain-exports'].includes(flag) && !flag.startsWith('vm=') && !flag.startsWith('--'))
  if (unknown !== undefined) throw new Error(`Unknown flag ${unknown} in ${config}`)
  const bytecode = base.startsWith('bytecode-')
  const typed = base.endsWith('typed') && !base.endsWith('untyped')
  const nativeApp = flags.includes('native-app')
  const { cc, cxx, unitFlags, hostFlags, libraries } = toolchain(hermes(vm === undefined ? undefined : vm.replace('vm=', '').toUpperCase()))
  const directory = join(here, 'out', variant, config)
  mkdirSync(directory, { recursive: true })
  await bundle(variant, typed, flags.includes('plain-exports'), directory)
  const reconcilerFlags = typed ? [...compilerFlags, ...typedFlags] : compilerFlags
  const objects = []
  const defines = []
  const files = []
  const compileUnit = (name, flags, define) => {
    const source = join(directory, `${name}.c`)
    const object = join(directory, `${name}.o`)
    const exportedName = name === 'reconciler' ? 'recon' : name
    run(shermes, [...flags, '-w', '-emit-c', `-exported-unit=${exportedName}`, '-o', source, join(directory, `${name}.js`)])
    run(cc, [source, ...unitFlags, '-o', object])
    objects.push(object)
    defines.push(define)
  }
  if (bytecode) {
    run(hermesc, [...reconcilerFlags, '-w', '-emit-binary', '-out', join(directory, 'reconciler.hbc'), join(directory, 'reconciler.js')])
    files.push(join(directory, 'reconciler.hbc'))
  } else {
    compileUnit('reconciler', reconcilerFlags, '-DNATIVE_UNIT')
  }
  if (nativeApp) {
    compileUnit('app', compilerFlags, '-DNATIVE_APP')
  } else {
    run(hermesc, [...compilerFlags, '-emit-binary', '-out', join(directory, 'app.hbc'), join(directory, 'app.js')])
    files.push(join(directory, 'app.hbc'))
  }
  const host = join(directory, 'host')
  run(cxx, [...hostFlags, ...defines, ...objects, ...libraries, '-o', host])
  if (!android) return [host, `--global=SCALE=${scale}`, ...hostOptions, ...files]
  const remote = `${deviceDirectory}/${variant}/${config.replaceAll('+', '_')}`
  run('adb', ['shell', `mkdir -p ${remote}`])
  run('adb', ['push', host, ...files, remote])
  const names = files.map((file) => file.slice(directory.length + 1))
  return ['adb', 'shell', `cd ${remote} && taskset ${cpus} ./host --global=SCALE=${scale} ${[...hostOptions, ...names].join(' ')}`]
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

// Build everything first, then interleave the runs, so a change in machine load hits every configuration.
const prepared = []
for (const variant of variants) {
  for (const config of configs) prepared.push({ variant: variant, config: config, command: await prepare(variant, config), times: new Map() })
}
const checksums = new Map()
for (let i = 0; i < runs; i++) {
  for (const { variant, config, command, times } of prepared) {
    const [executable, ...args] = command
    const lines = run(executable, args).trim().split('\n')
    if (!lines[0].startsWith('check\tok')) throw new Error(`${variant} ${config}: correctness check failed: ${lines[0]}`)
    for (const line of lines.slice(1)) {
      const [scenario, ms, checksum] = line.split('\t')
      times.set(scenario, [...(times.get(scenario) ?? []), Number(ms)])
      const expected = checksums.get(scenario) ?? checksum
      checksums.set(scenario, expected)
      if (checksum !== expected) throw new Error(`${variant} ${config}: ${scenario} produced different host operations`)
    }
  }
  console.error(`round ${i + 1}/${runs} done`)
}

// Median, with the fastest run in brackets: on a busy machine the minimum is the steadier number.
const scenarios = [...checksums.keys()]
const baseline = prepared[0].times
console.log(['variant', 'config', ...scenarios].join('\t'))
for (const { variant, config, times } of prepared) {
  const cells = scenarios.map((scenario) => {
    const values = times.get(scenario)
    const speedup = median(baseline.get(scenario)) / median(values)
    return `${median(values)} [${Math.min(...values)}] ${speedup.toFixed(2)}x`
  })
  console.log([variant, config, ...cells].join('\t'))
}
