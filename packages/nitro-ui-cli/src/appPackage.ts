import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { writeChanged } from './files'
import type { NativeModule } from './nativeModules'
import { widgetsSwiftSource, type WidgetDeclaration, type WidgetNativeDependencies } from './widgets'

const widgetsModuleName = 'NitroWidgets'

/** The app's widgets and the native code their extension links. */
export interface AppWidgets {
  declarations: WidgetDeclaration[]
  dependencies: WidgetNativeDependencies
}

/** A Swift package product whose HybridClasses the generated code registers. */
type LinkedModule = Pick<NativeModule, 'name' | 'wrapper' | 'namespace'>


function registrationSource(header: string, functionName: string, modules: LinkedModule[]): string {
  const includes = modules.map((module) => `#include <${module.name}/${module.name}Autolinking.hpp>`)
  const registrations = modules.map((module) => `    margelo::nitro::${module.namespace}::registerHybridClasses();`)
  return `
#include "${header}"
#include <mutex>
${includes.join('\n')}

void ${functionName}(void) {
  static std::once_flag once;
  std::call_once(once, [] {
${registrations.join('\n')}
  });
}
`.trim()
}

function registrationHeader(functionName: string): string {
  return `
#pragma once
#ifdef __cplusplus
extern "C" {
#endif
void ${functionName}(void);
#ifdef __cplusplus
}
#endif
`.trim()
}

export async function writeAppPackage(root: string, modules: NativeModule[], widgets: AppWidgets | undefined): Promise<void> {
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
  const directory = join(root, '.nitro/app')
  const widgetsDirectory = join(directory, 'Widgets')
  const widgetsModule = modules.find((module) => module.name === widgetsModuleName)
  if (widgets !== undefined && widgetsModule === undefined) {
    throw new Error('The app has *.widget.tsx files but does not depend on nitro-ui-widgets. Run bun add nitro-ui-widgets.')
  }

  // The widget extension links the headless runtime and only the Nitro modules its JavaScript imports.
  let widgetProducts: string
  let widgetTargets: string
  const widgetModules: LinkedModule[] = []
  if (widgets !== undefined && widgetsModule !== undefined) {
    // Framework packages such as networking are registered like app modules where widgets use them.
    for (const module of widgets.dependencies.frameworkModules) {
      widgetModules.push({ name: module.name, wrapper: module.packageName, namespace: module.namespace })
      if (packages.some((item) => item.wrapper === module.packageName) === false) {
        dependencies.push(`    .package(path: "../native/${module.packageName}")`)
      }
    }
    widgetModules.push(...widgets.dependencies.modules)
    if (widgetModules.includes(widgetsModule) === false) widgetModules.push(widgetsModule)
    const moduleProducts = widgetModules.map((module) => `        .product(name: "${module.name}", package: "${module.wrapper}")`)
    widgetProducts = `,\n    .library(name: "NitroUIAppWidgets", targets: ["NitroUIAppWidgets"])`
    widgetTargets = `,
    .target(
      name: "NitroUIAppWidgetModules",
      dependencies: [
${moduleProducts.join(',\n')}
      ],
      path: "Widgets/Modules",
      publicHeadersPath: "include"
    ),
    .target(
      name: "NitroUIAppWidgets",
      dependencies: [
        "NitroUIAppWidgetModules",
        .product(name: "NitroWidgetsExtension", package: "${widgetsModule.wrapper}")
      ],
      path: "Widgets/Swift",
      swiftSettings: [
        .enableUpcomingFeature("InternalImportsByDefault"),
        .interoperabilityMode(.Cxx)
      ]
    )`
  } else {
    widgetProducts = ''
    widgetTargets = ''
  }

  const manifest = `
// swift-tools-version: 6.4
import PackageDescription

let package = Package(
  name: "NitroUIApp",
  platforms: [.iOS(.v16)],
  products: [
    .library(name: "NitroUIApp", targets: ["NitroUIApp"])${widgetProducts}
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
    )${widgetTargets}
  ],
  cxxLanguageStandard: .cxx20
)
`.trim()
  const source = registrationSource('NitroUIApp.h', 'nitroUIRegisterAppModules', modules)
  const header = registrationHeader('nitroUIRegisterAppModules')
  const manifestPath = join(directory, 'Package.swift')
  const sourcePath = join(directory, 'Sources/NitroUIApp.cpp')
  const headerPath = join(directory, 'Sources/include/NitroUIApp.h')
  await writeChanged(manifestPath, `${manifest}\n`)
  await writeChanged(sourcePath, `${source}\n`)
  await writeChanged(headerPath, `${header}\n`)
  if (widgets === undefined || widgetTargets === '') {
    await rm(widgetsDirectory, { recursive: true, force: true })
    return
  }
  const widgetSource = registrationSource('NitroUIAppWidgetModules.h', 'nitroUIRegisterWidgetModules', widgetModules)
  const widgetHeader = registrationHeader('nitroUIRegisterWidgetModules')
  await writeChanged(join(widgetsDirectory, 'Modules/NitroUIAppWidgetModules.cpp'), `${widgetSource}\n`)
  await writeChanged(join(widgetsDirectory, 'Modules/include/NitroUIAppWidgetModules.h'), `${widgetHeader}\n`)
  await writeChanged(join(widgetsDirectory, 'Swift/NitroUIAppWidgets.swift'), widgetsSwiftSource(widgets.declarations))
}
