import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { FunctionType } from '../types/FunctionType.js'
import { SwiftCxxBridgedType } from './SwiftCxxBridgedType.js'

export function createSwiftFunctionBridge(
  functionType: FunctionType
): SourceFile {
  const swiftClassName = functionType.specializationName
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')

  const requiredImports = functionType
    .getRequiredImports('swift')
    .map((i) => `import ${i.name}`)
  requiredImports.push('import NitroModulesAppleSwift')
  requiredImports.push('import CxxStdlib')
  requiredImports.push(`import ${NitroConfig.current.getIosModuleName()}AppleCxx`)
  const imports = requiredImports.filter(isNotDuplicate)
  const parameterTypes = functionType.parameters.map((p) => p.getCode('swift'))
  const returnType = functionType.returnType.getCode('swift')
  const closureType = `(${parameterTypes.join(', ')}) -> ${returnType}`

  const parametersBridged = functionType.parameters.map((p) => ({
    escapedName: p.escapedName,
    bridged: new SwiftCxxBridgedType(p, true)
  }) as const)
  const returnBridged = new SwiftCxxBridgedType(functionType.returnType, true)

  let parametersSwiftImplCode: string
  if (parametersBridged.some((p) => p.bridged.needsSpecialHandling)) {
    parametersSwiftImplCode = `
${parametersBridged.map((p) => p.bridged.parse(p.escapedName, 'c++', 'swift', 'swift')).join(', ')}
    `.trim()
  } else {
    parametersSwiftImplCode = `
${parametersBridged.map((p) => p.escapedName).join(', ')}
    `.trim()
  }

  let callSwiftImplCode: string
  if (returnBridged.needsSpecialHandling) {
    callSwiftImplCode = `
let __result = self.callSync(${indent(parametersSwiftImplCode, '  ')})
return ${returnBridged.parseFromSwiftToCpp('__result', 'swift')}
`.trim()
  } else {
    callSwiftImplCode = `
return self.callSync(${indent(parametersSwiftImplCode, '  ')})
  `.trim()
  }


  const code = `
${createFileMetadataString(`${swiftClassName}.swift`)}

${imports.join('\n')}

public typealias ${functionType.specializationName} = ${bridgeNamespace}.${functionType.specializationName}

extension ${functionType.specializationName}: Callback<(${parameterTypes.join(', ')}), ${returnType}> {
  public func callSync(_ arguments: (${parameterTypes.join(', ')})) -> ${returnType} {
    // TODO: Not yet implemented!
    fatalError("wip")
  }

  public func callAndForget(_ arguments: (${parameterTypes.join(', ')})) {
    // TODO: Not yet implemented!
    fatalError("wip")
  }

  public func callAsync(_ arguments: (${parameterTypes.join(', ')})) -> Promise<${returnType}> {
    // TODO: Not yet implemented!
    fatalError("wip")
  }

  // TODO: consuming?
  public init(_ closure: @escaping ${closureType}) {
    self = Self.make(.init(closure))
  }
}

extension Callback<(${parameterTypes.join(', ')}), ${returnType}> {
  typealias bridge = ${bridgeNamespace}
  func toCpp() -> ${functionType.specializationName} {
    if let self = self as? ${functionType.specializationName} {
      return self
    } else {
      return ${functionType.specializationName}.make(.init({ (${functionType.parameters.map((p) => p.escapedName).join(', ')}) -> ${returnBridged.getTypeCode('swift')} in
        ${indent(callSwiftImplCode, '        ')}
      }))
    }
  }
}

internal struct ${functionType.specializationName}_Swift: Callback<(${parameterTypes.join(', ')}), ${returnType}> {
  private let closure: ${closureType}
  init(_ closure: @escaping ${closureType}) {
    self.closure = closure
  }

  func callSync(_ arguments: (${parameterTypes.join(', ')})) -> ${returnType} {
    // TODO: Not yet implemented!
    fatalError("wip")
  }

  func callAndForget(_ arguments: (${parameterTypes.join(', ')})) {
    // TODO: Not yet implemented!
    fatalError("wip")
  }

  func callAsync(_ arguments: (${parameterTypes.join(', ')})) -> Promise<${returnType}> {
    // TODO: Not yet implemented!
    fatalError("wip")
  }
}
  `.trim()

  return {
    content: code,
    language: 'swift',
    name: `${swiftClassName}.swift`,
    platform: 'ios',
    subdirectory: [],
  }
}
