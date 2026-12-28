import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { prebuiltDirectory, prebuiltVersion } from '../../nitro-ui-cli/src/prebuilt'
import { run } from '../../nitro-ui-cli/src/run'

const root = resolve(import.meta.dir, '..')
const build = join(root, '.build/prebuilt-apple')
const cli = resolve(root, '../nitro-ui-cli')
const unit = prebuiltDirectory('hermes-apple', cli)
const output = join(unit, 'NitroHermes.xcframework')
// The targets behind the `Hermes` product. Xcode links each one into a single relocatable object.
const targets = ['Hermes', 'HermesDTOA', 'HermesIntl', 'HermesJSI', 'HermesLLVH', 'HermesRuntimeTypeInfo', 'HermesVM', 'HermesZip']
const platforms = [
  { name: 'iphoneos', destination: 'generic/platform=iOS', products: 'Release-iphoneos' },
  { name: 'iphonesimulator', destination: 'generic/platform=iOS Simulator', products: 'Release-iphonesimulator' },
  { name: 'macosx', destination: 'generic/platform=macOS', products: 'Release' },
]

const version = await prebuiltVersion('hermes-apple', cli)
if (version === undefined) throw new Error('Build the prebuilt in a checkout of this repository, with the Hermes submodule at its pinned commit.')
await rm(unit, { recursive: true, force: true })
await rm(build, { recursive: true, force: true })
const libraries: string[] = []
for (const platform of platforms) {
  const directory = join(build, platform.name)
  // Xcode compiles the package with the flags from Package.swift, the same ones an app build uses.
  await run(['xcodebuild', 'build', '-scheme', 'Hermes', '-configuration', 'Release', '-destination', platform.destination, '-derivedDataPath', directory], root)
  const products = join(directory, 'Build/Products', platform.products)
  const objects = targets.map((target) => join(products, `${target}.o`))
  const library = join(directory, 'libNitroHermes.a')
  await run(['xcrun', 'libtool', '-static', '-o', library, ...objects], root)
  // The objects' debug map names intermediate files that only exist on this machine.
  await run(['xcrun', 'strip', '-S', library], root)
  libraries.push('-library', library)
}
await mkdir(unit, { recursive: true })
await run(['xcodebuild', '-create-xcframework', ...libraries, '-output', output], root)
const marker = join(unit, 'version')
await writeFile(marker, `${version}\n`)
console.log(`Wrote ${output}`)
