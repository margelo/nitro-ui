import { reservedNamespaces } from './createModule'
import type { NativeModule } from './nativeModules'

// NitroUI's own modules on RuntimeModule.
const frameworkProperties = new Set(['networking', 'ui'])

/** The module's property on `RuntimeModule`, so `NitroStorage` becomes `.nitroStorage` and `MMKVStorage` becomes `.mmkvStorage`. */
export function runtimeModuleProperty(name: string): string {
  const property = name.replace(/^[A-Z]+(?![a-z])|^[A-Z]/, (prefix) => prefix.toLowerCase())
  return reservedNamespaces.has(property) || frameworkProperties.has(property) ? `${property}Module` : property
}

/** Generates the Swift package targets that make a native module available to a `JSRuntime`. */
export function runtimeModule(module: NativeModule) {
  const target = `${module.name}RuntimeModule`
  const property = runtimeModuleProperty(module.name)
  const register = `nitroUIRegister${module.name}`
  // Swift can't name the generated C++ function reliably, because every Nitro module extends the same namespace.
  const targets = `
    .target(
      name: "${target}Cxx",
      dependencies: [.product(name: "${module.name}", package: "${module.wrapper}")],
      path: "Modules/${target}/Cxx",
      publicHeadersPath: "include"
    ),
    .target(
      name: "${target}",
      dependencies: [
        "${target}Cxx",
        .product(name: "NitroUIRuntimeCore", package: "nitro-ui-runtime")
      ],
      path: "Modules/${target}/Swift",
      swiftSettings: [.interoperabilityMode(.Cxx)]
    )
`.slice(1, -1)
  const header = `
#pragma once
#ifdef __cplusplus
extern "C" {
#endif
void ${register}(void);
#ifdef __cplusplus
}
#endif
`.trim()
  const source = `
#include "${target}Cxx.h"
#include <${module.name}/${module.name}Autolinking.hpp>

void ${register}(void) {
  margelo::nitro::${module.namespace}::registerHybridClasses();
}
`.trim()
  const swift = `
@_exported import NitroUIRuntimeCore
import ${target}Cxx

extension RuntimeModule {
  /// The HybridObjects of ${module.name}.
  public static var ${property}: RuntimeModule {
    return RuntimeModule { ${register}() }
  }
}
`.trim()
  const files = [
    { path: `${target}/Cxx/include/${target}Cxx.h`, contents: header },
    { path: `${target}/Cxx/${target}Cxx.cpp`, contents: source },
    { path: `${target}/Swift/${target}.swift`, contents: swift },
  ]
  return { target: target, property: property, register: register, targets: targets, files: files }
}
