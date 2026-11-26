import { join } from 'node:path'
import { writeChanged } from './files'
import type { NativeModule } from './nativeModules'

export async function writeAppPackage(root: string, modules: NativeModule[]): Promise<void> {
  const packages = [
    { wrapper: 'layout-provider', product: 'NitroLayoutProvider' },
    { wrapper: 'react-nitro-runtime', product: 'ReactNitroRuntime' },
    { wrapper: 'react-nitro-renderer', product: 'ReactNitroRenderer' },
    { wrapper: 'react-nitro-networking', product: 'ReactNitroNetworking' },
    { wrapper: 'react-nitro-dev', product: 'ReactNitroDev' },
  ]
  for (const module of modules) packages.push({ wrapper: module.wrapper, product: module.name })
  const dependencies = packages.map((item) => `    .package(path: "../native/${item.wrapper}")`)
  const products = packages.map((item) => `        .product(name: "${item.product}", package: "${item.wrapper}")`)
  const manifest = `
// swift-tools-version: 6.4
import PackageDescription

let package = Package(
  name: "ReactNitroApp",
  platforms: [.iOS(.v16)],
  products: [.library(name: "ReactNitroApp", targets: ["ReactNitroApp"])],
  dependencies: [
${dependencies.join(',\n')}
  ],
  targets: [
    .target(
      name: "ReactNitroApp",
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
#include "ReactNitroApp.h"
#include <mutex>
${includes.join('\n')}

void reactNitroRegisterAppModules(void) {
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
void reactNitroRegisterAppModules(void);
#ifdef __cplusplus
}
#endif
`.trim()
  const directory = join(root, '.nitro/app')
  const manifestPath = join(directory, 'Package.swift')
  const sourcePath = join(directory, 'Sources/ReactNitroApp.cpp')
  const headerPath = join(directory, 'Sources/include/ReactNitroApp.h')
  await writeChanged(manifestPath, `${manifest}\n`)
  await writeChanged(sourcePath, `${source}\n`)
  await writeChanged(headerPath, `${header}\n`)
}
