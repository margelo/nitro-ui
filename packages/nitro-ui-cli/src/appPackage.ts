import { readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { directoryExists, writeChanged } from './files'
import type { NativeModule } from './nativeModules'
import { runtimeModule } from './runtimeModule'

function createRuntimeModules(modules: NativeModule[]) {
  const names = new Map<string, string>()
  return modules.map((module) => {
    const generated = runtimeModule(module)
    const other = names.get(generated.property)
    if (other !== undefined) throw new Error(`Native modules ${other} and ${module.name} would both be .${generated.property} on iOS. Rename apple.moduleName in one of their nitro.json files.`)
    names.set(generated.property, module.name)
    return generated
  })
}

export async function writeAppPackage(root: string, modules: NativeModule[]): Promise<void> {
  const packages = [
    { wrapper: 'layout-provider', product: 'NitroLayoutProvider' },
    { wrapper: 'nitro-ui-runtime', product: 'NitroUIRuntime' },
    { wrapper: 'nitro-ui-renderer', product: 'NitroUIRenderer' },
    { wrapper: 'nitro-networking', product: 'NitroUINetworking' },
    { wrapper: 'nitro-ui-dev', product: 'NitroUIDev' },
  ]
  const wrappers = [...packages, ...modules].map((item) => item.wrapper)
  const dependencies = wrappers.map((wrapper) => `    .package(path: "../native/${wrapper}")`)
  const runtimeModules = createRuntimeModules(modules)
  const products = [
    ...packages.map((item) => `        .product(name: "${item.product}", package: "${item.wrapper}")`),
    ...runtimeModules.map((module) => `        "${module.target}",\n        "${module.target}Cxx"`),
  ]
  // An extension links the runtime modules it needs, and not NitroUIApp with the UI and the other modules.
  const appProducts = ['NitroUIApp', ...runtimeModules.map((module) => module.target)]
  const libraries = appProducts.map((name) => `    .library(name: "${name}", targets: ["${name}"])`)
  const manifest = `
// swift-tools-version: 6.4
import PackageDescription

let package = Package(
  name: "NitroUIApp",
  platforms: [.iOS(.v16)],
  products: [
${libraries.join(',\n')}
  ],
  dependencies: [
${dependencies.join(',\n')}
  ],
  targets: [
    .target(
      name: "NitroUIApp",
      dependencies: [
${products.join(',\n')}
      ],
      path: "Sources",
      swiftSettings: [.interoperabilityMode(.Cxx)]
    )${runtimeModules.map((module) => `,\n${module.targets}`).join('')}
  ],
  cxxLanguageStandard: .cxx20
)
`.trim()
  const imports = runtimeModules.map((module) => `import ${module.target}\nimport ${module.target}Cxx\n`)
  const properties = runtimeModules.map((module) => `.${module.property}`)
  const registrations = runtimeModules.map((module) => `  ${module.register}()\n`)
  const source = `
import NitroUIRuntime
${imports.join('')}
extension Array where Element == RuntimeModule {
  /// The app's installed native libraries and local modules.
  public static var installed: [RuntimeModule] {
    return [${properties.join(', ')}]
  }
}

@available(*, deprecated, message: "Override runtimeModules in the AppDelegate with .app + .installed instead.")
public func nitroUIRegisterAppModules() {
${registrations.join('')}}
`.trim()
  const directory = join(root, '.nitro/app')
  const manifestPath = join(directory, 'Package.swift')
  const sourcesDirectory = join(directory, 'Sources')
  const sourcePath = join(sourcesDirectory, 'NitroUIApp.swift')
  await writeChanged(manifestPath, `${manifest}\n`)
  await writeChanged(sourcePath, `${source}\n`)
  await removeUnexpected(sourcesDirectory, new Set(['NitroUIApp.swift']))
  const modulesDirectory = join(directory, 'Modules')
  for (const module of runtimeModules) {
    for (const file of module.files) {
      const path = join(modulesDirectory, file.path)
      await writeChanged(path, `${file.contents}\n`)
    }
  }
  await removeUnexpected(modulesDirectory, new Set(runtimeModules.map((module) => module.target)))
}

// Files from an earlier SDK or a removed library would still be compiled.
async function removeUnexpected(directory: string, expected: Set<string>): Promise<void> {
  if (await directoryExists(directory) === false) return
  for (const entry of await readdir(directory)) {
    if (expected.has(entry)) continue
    const path = join(directory, entry)
    await rm(path, { recursive: true, force: true })
  }
}
