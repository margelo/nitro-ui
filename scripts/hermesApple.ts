import { copyFile, mkdir, mkdtemp, readdir, rm, symlink } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { run } from '../packages/nitro-ui-cli/src/run'
import { hermes, prebuiltLibraries, prebuiltVersion } from './hermesPrebuilt'

const configurations = ['Debug', 'Release'] as const
const sdks = [
  { name: 'iphoneos', destination: 'generic/platform=iOS', architectures: 'arm64' },
  { name: 'iphonesimulator', destination: 'generic/platform=iOS Simulator', architectures: 'arm64 x86_64' },
] as const

/** Changes whenever the Hermes sources, the manifest that builds them, or this recipe change. */
export async function appleVersion() {
  const inputs = ['Package.swift', 'prebuilt/apple/package.json']
  // Package.swift compiles these alongside the Hermes sources.
  const compiled = new Bun.Glob('{Generated,Modules,Debugger}/**')
  for await (const path of compiled.scan({ cwd: hermes })) inputs.push(path)
  return prebuiltVersion(inputs, [import.meta.path])
}

function libraryPath(root: string, sdk: string, configuration: string) {
  return join(root, sdk, `libHermes${configuration}.a`)
}

/** Builds from a linked copy of the package, so Xcode's package state stays out of the source tree. */
async function build(temporary: string, staged: string) {
  if (process.platform !== 'darwin') throw new Error('Build the prebuilt Hermes libraries on a Mac with Xcode.')
  const source = await mkdtemp(join(temporary, 'source-'))
  for (const entry of await readdir(hermes)) {
    if (entry === 'Package.swift' || entry.startsWith('.') || entry === 'node_modules' || entry === 'prebuilt' || entry === 'compilers') continue
    await symlink(join(hermes, entry), join(source, entry))
  }
  await copyFile(join(hermes, 'Package.swift'), join(source, 'Package.swift'))
  for (const configuration of configurations) {
    for (const sdk of sdks) {
      const derivedData = join(temporary, `build-${configuration}-${sdk.name}`)
      const settings = ['CODE_SIGNING_ALLOWED=NO', `ARCHS=${sdk.architectures}`, 'ONLY_ACTIVE_ARCH=NO', 'COMPILER_INDEX_STORE_ENABLE=NO']
      const command = ['xcodebuild', '-scheme', 'Hermes', '-configuration', configuration, '-destination', sdk.destination, '-derivedDataPath', derivedData, ...settings, 'build']
      await run(command, source)
      // SwiftPM links each target into one object file. Hermes needs all of them.
      const products = join(derivedData, 'Build/Products', `${configuration}-${sdk.name}`)
      const objects = new Bun.Glob('Hermes*.o')
      const paths: string[] = []
      for await (const path of objects.scan({ cwd: products })) paths.push(join(products, path))
      paths.sort()
      const names = paths.map((path) => path.slice(products.length + 1))
      if (names.includes('Hermes.o') === false || names.includes('HermesJSI.o') === false) throw new Error(`Missing Hermes objects in ${products}.`)
      const library = libraryPath(staged, sdk.name, configuration)
      await mkdir(join(staged, sdk.name), { recursive: true })
      await run(['libtool', '-static', '-no_warning_for_no_symbols', '-o', library, ...paths], source)
      await rm(derivedData, { recursive: true, force: true })
    }
  }
}

export async function appleLibraries(version: string, mode: 'prepare' | 'publish', packDirectory?: string) {
  const libraries = configurations.flatMap((configuration) => sdks.map((sdk) => libraryPath('', sdk.name, configuration)))
  await prebuiltLibraries({ platform: 'apple', version: version, libraries: libraries, build: build }, mode, packDirectory)
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { publish: { type: 'boolean', default: false }, pack: { type: 'string' } } })
  const version = await appleVersion()
  const destination = values.pack === undefined ? undefined : resolve(values.pack)
  if (values.publish) await appleLibraries(version, 'publish')
  else await appleLibraries(version, 'prepare', destination)
}
