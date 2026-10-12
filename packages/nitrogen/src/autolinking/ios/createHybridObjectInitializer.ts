import { NitroConfig } from '../../config/NitroConfig.js'
import { getImportsCode } from '../../syntax/getImportCode.js'
import { createCppHybridObjectRegistration } from '../../syntax/c++/CppHybridObjectRegistration.js'
import { createFileMetadataString } from '../../syntax/helpers.js'
import type { SourceFile, SourceImport } from '../../syntax/SourceFile.js'
import { createSwiftHybridObjectRegistration } from '../../syntax/swift/SwiftHybridObjectRegistration.js'
import { indent } from '../../utils.js'
import { getUmbrellaHeaderName } from './createSwiftUmbrellaHeader.js'
import { getImportCode } from '../../syntax/getImportCode.js'

type SwiftFile = Omit<SourceFile, 'language'> & { language: 'swift' }

export function createHybridObjectIntializer(): [SourceFile, SourceFile, SwiftFile] | [] {
  const autolinkingClassName = `${NitroConfig.current.getIosModuleName()}Autolinking`
  const umbrellaHeaderName = getUmbrellaHeaderName()
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const namespace = NitroConfig.current.getCxxNamespace('c++')

  const autolinkedHybridObjects =
    NitroConfig.current.getAutolinkedHybridObjects()

  const swiftRegistrations: string[] = []
  const cppRegistrations: string[] = []
  const cppImports: SourceImport[] = []
  let containsSwiftObjects = false
  for (const hybridObjectName of Object.keys(autolinkedHybridObjects)) {
    const implementation =
      NitroConfig.current.getIosAutolinkedImplementation(hybridObjectName)
    if (implementation == null) {
      continue
    }

    switch (implementation.language) {
      case 'c++': {
        // Autolink a C++ HybridObject!
        const { cppCode, requiredImports } = createCppHybridObjectRegistration({
          hybridObjectName: hybridObjectName,
          cppClassName: implementation.implementationClassName,
        })
        cppImports.push(...requiredImports)
        cppRegistrations.push(cppCode)
        break
      }
      case 'swift': {
        // Autolink a Swift HybridObject!
        containsSwiftObjects = true
        const { cppCode, requiredImports, swiftRegistrationMethods } =
          createSwiftHybridObjectRegistration({
            hybridObjectName: hybridObjectName,
            swiftClassName: implementation.implementationClassName,
          })
        cppImports.push(...requiredImports)
        cppRegistrations.push(cppCode)
        swiftRegistrations.push(swiftRegistrationMethods)
        break
      }
      default:
        throw new Error(
          `The HybridObject "${hybridObjectName}" cannot be autolinked on iOS - Language "${implementation.language}" is not supported on iOS!`
        )
    }
  }

  if (cppRegistrations.length === 0) {
    // Nothing to autolink!
    return []
  }

  const umbrellaInclude = containsSwiftObjects
    ? `#include "${umbrellaHeaderName}"`
    : ''
  const includes = cppImports.map((i) => getImportCode(i, 'implementation')).join('\n')

  const cppHeaderCode = `
${createFileMetadataString(`${autolinkingClassName}.hpp`)}

#pragma once

namespace ${namespace} {
  // Register all autolinked HybridObjects
  void registerHybridObjectConstructors();
} // namespace ${namespace}

  `.trim()
  const cppImplementationCode = `
${createFileMetadataString(`${autolinkingClassName}.cpp`)}

#include "${autolinkingClassName}.hpp"
#include <NitroModulesCxx/HybridObjectRegistry.hpp>
${umbrellaInclude}
#include <type_traits>

${includes}

namespace ${namespace} {
  void registerHybridObjectConstructors() {
    using namespace margelo::nitro;
    using namespace ${NitroConfig.current.getCxxNamespace('c++')};

    ${indent(cppRegistrations.join('\n'), '    ')}
  }
} // namespace ${namespace}
  `.trim()

  const swiftImports = getImportsCode([
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'private' },
    {
      language: 'swift',
      name: `${NitroConfig.current.getIosModuleName()}AppleCxx`,
      access: 'public',
    },
  ])
  const swiftCode = `
${createFileMetadataString(`${autolinkingClassName}.swift`)}

${swiftImports}

// TODO: Use empty enums once Swift supports exporting them as namespaces
//       See: https://github.com/swiftlang/swift/pull/83616
@_expose(Cxx)
public final class ${autolinkingClassName} {
  public typealias bridge = ${bridgeNamespace}

  ${indent(swiftRegistrations.join('\n\n'), '  ')}
}
  `.trim()

  return [
    {
      content: cppHeaderCode,
      language: 'c++',
      name: `${autolinkingClassName}.hpp`,
      platform: 'ios',
      subdirectory: [],
    },
    {
      content: cppImplementationCode,
      language: 'c++',
      name: `${autolinkingClassName}.cpp`,
      platform: 'ios',
      subdirectory: [],
    },
    {
      content: swiftCode,
      language: 'swift',
      name: `${autolinkingClassName}.swift`,
      platform: 'ios',
      subdirectory: [],
    },
  ]
}
