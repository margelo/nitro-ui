import { join } from 'node:path'
import { writeChanged } from './files'
import type { NativeModule } from './nativeModules'

export async function writeAppPackage(root: string, modules: NativeModule[]): Promise<void> {
  const packages = [
    { wrapper: 'layout-provider', product: 'NitroLayoutProvider' },
    { wrapper: 'nitro-ui-runtime', product: 'NitroUIRuntime' },
    { wrapper: 'nitro-ui-renderer', product: 'NitroUIRenderer' },
    { wrapper: 'nitro-ui-networking', product: 'NitroUINetworking' },
    { wrapper: 'nitro-ui-dev', product: 'NitroUIDev' },
  ]
  for (const module of modules) packages.push({ wrapper: module.wrapper, product: module.name })
  const dependencies = packages.map((item) => `    .package(path: "../native/${item.wrapper}")`)
  const products = packages.map((item) => `        .product(name: "${item.product}", package: "${item.wrapper}")`)
  const manifest = `
// swift-tools-version: 6.4
import PackageDescription

let package = Package(
  name: "NitroUIApp",
  platforms: [.iOS(.v16)],
  products: [.library(name: "NitroUIApp", targets: ["NitroUIApp"])],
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
    )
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
}
