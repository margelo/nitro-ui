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
  for (const module of modules) packages.push({ wrapper: module.wrapper, product: module.name })
  const dependencies = packages.map((item) => `    .package(path: "../native/${item.wrapper}")`)
  const products = packages.map((item) => `        .product(name: "${item.product}", package: "${item.wrapper}")`)
  const runtimeModules = createRuntimeModules(modules)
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
      publicHeadersPath: "include"
    )${runtimeModules.map((module) => `,\n${module.targets}`).join('')}
  ],
  cxxLanguageStandard: .cxx20
)
`.trim()
  const includes = modules.map((module) => `#include <${module.name}/${module.name}Autolinking.hpp>`)
  const registrations = modules.map((module) => `    margelo::nitro::${module.namespace}::registerHybridClasses();`)
  const source = `
#include "NitroUIApp.h"
#include <mutex>
${includes.join('\n')}

void nitroUIRegisterAppModules(void) {
  static std::once_flag once;
  std::call_once(once, [] {
${registrations.join('\n')}
  });
}
`.trim()
  const header = `
#pragma once
#ifdef __cplusplus
extern "C" {
#endif
void nitroUIRegisterAppModules(void);
#ifdef __cplusplus
}
#endif
`.trim()
  const directory = join(root, '.nitro/app')
  const manifestPath = join(directory, 'Package.swift')
  const sourcePath = join(directory, 'Sources/NitroUIApp.cpp')
  const headerPath = join(directory, 'Sources/include/NitroUIApp.h')
  await writeChanged(manifestPath, `${manifest}\n`)
  await writeChanged(sourcePath, `${source}\n`)
  await writeChanged(headerPath, `${header}\n`)
  const modulesDirectory = join(directory, 'Modules')
  for (const module of runtimeModules) {
    for (const file of module.files) {
      const path = join(modulesDirectory, file.path)
      await writeChanged(path, `${file.contents}\n`)
    }
  }
  if (await directoryExists(modulesDirectory) === false) return
  const expected = new Set(runtimeModules.map((module) => module.target))
  for (const entry of await readdir(modulesDirectory)) {
    if (expected.has(entry)) continue
    const path = join(modulesDirectory, entry)
    await rm(path, { recursive: true, force: true })
  }
}
