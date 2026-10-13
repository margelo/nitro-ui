import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { Method } from '../Method.js'
import type { Parameter } from '../Parameter.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { createFileMetadataString } from '../helpers.js'
import { getImportsCode } from '../getImportCode.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { createSwiftHybridMethod } from './SwiftHybridMethod.js'
import { getSwiftHybridImplementationName } from './SwiftHybridImplementation.js'
import { getSwiftImports, getSwiftImplementationImports } from './getSwiftImports.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { indent } from '../../utils.js'

interface SwiftHybridClassOptions {
  spec: HybridObjectSpec<'swift'>
  constructorParameters: Parameter[] | undefined
  staticMethods: Method[]
}

export function getSwiftHybridClassName(spec: HybridObjectSpec): string {
  return `${getHybridObjectName(spec.name).HybridTSpec}Class`
}

export function createSwiftHybridClass({
  spec,
  constructorParameters,
  staticMethods,
}: SwiftHybridClassOptions): SourceFile[] {
  if (constructorParameters == null && staticMethods.length === 0) return []
  const nativeImplementation = spec.implementation
  if (nativeImplementation == null) {
    throw new Error(
      `${spec.name}: Constructors and static methods require a Swift implementation.`
    )
  }
  const implementation = getSwiftHybridImplementationName(spec)
  const cppClassName = getSwiftHybridClassName(spec)
  const swiftClassName = `${cppClassName}_cxx`
  const classMethods = [...staticMethods]
  if (constructorParameters != null) {
    classMethods.unshift(
      new Method(
        'constructor',
        new HybridObjectType(spec),
        constructorParameters
      )
    )
  }
  const cppDeclarations: string[] = []
  const cppImplementations: string[] = []
  const swiftImplementations: string[] = []
  const swiftImports: SourceImport[] = []
  for (const method of classMethods) {
    let kind: 'constructor' | 'static' = 'static'
    if (method.name === 'constructor') kind = 'constructor'
    const lowered = createSwiftHybridMethod(
      spec,
      method,
      method.name,
      'method',
      true,
      { kind, implementation, cppClassName, swiftClassName }
    )
    cppDeclarations.push(...lowered.cppHeaderDeclarations)
    cppImplementations.push(...lowered.cppMethodImplementations)
    swiftImplementations.push(...lowered.swiftMethodImplementations)
    swiftImports.push(...lowered.swiftImports)
  }
  const memberTypes = classMethods.flatMap((method) => [
    method.returnType,
    ...method.parameters.map((parameter) => parameter.type),
  ])
  const swiftTypes = memberTypes.map(wrapSwiftType)
  const cppIncludes = getImportsCode(
    classMethods.flatMap((method) => method.getRequiredImports('c++')),
    'implementation'
  )
  const swiftIncludes = getImportsCode([
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'internal' },
    { language: 'swift', name: 'CxxStdlib', access: 'internal' },
    {
      language: 'swift',
      name: `${spec.config.getIosModuleName()}AppleCxx`,
      access: 'public',
    },
    ...getSwiftImports(classMethods, 'internal'),
    ...getSwiftImplementationImports(spec),
    ...swiftImports,
  ])
  const namespace = spec.config.getCxxNamespace('c++')
  const bridgeNamespace = spec.config.getSwiftBridgeNamespace('swift')
  const umbrellaHeader = getUmbrellaHeaderName(spec.config)
  const swiftCode = `
${createFileMetadataString(`${swiftClassName}.swift`)}

${swiftIncludes}

/// Native construction and static calls for ${spec.name}.
@_expose(Cxx)
public final class ${swiftClassName} {
  public typealias bridge = ${bridgeNamespace}

  ${indent(swiftImplementations.join('\n\n'), '  ')}
}
`.trim()
  const cppHeaderCode = `
${createFileMetadataString(`${cppClassName}.hpp`)}

#pragma once

// This header is used only by C++ implementation files.
#include "${umbrellaHeader}"
${cppIncludes}

namespace ${namespace} {

struct ${cppClassName} final {
  ${indent(cppDeclarations.join('\n'), '  ')}
};

} // namespace ${namespace}
`.trim()
  const cppImplementationCode = `
${createFileMetadataString(`${cppClassName}.cpp`)}

#include "${cppClassName}.hpp"
#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <NitroModulesSwiftBridge/SwiftResult.hpp>
#include <optional>

namespace ${namespace} {

${cppImplementations.join('\n\n')}

} // namespace ${namespace}
`.trim()
  return [
    {
      name: `${swiftClassName}.swift`,
      language: 'swift',
      platform: 'ios',
      subdirectory: [],
      content: swiftCode,
    },
    {
      name: `${cppClassName}.hpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: cppHeaderCode,
    },
    {
      name: `${cppClassName}.cpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: cppImplementationCode,
    },
    ...swiftTypes.flatMap((type) => type.getExtraFiles()),
  ]
}
