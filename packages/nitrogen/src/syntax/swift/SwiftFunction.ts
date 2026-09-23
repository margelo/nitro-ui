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
    bridged: new SwiftCxxBridgedType(p, false)
  }) as const)
  const returnBridged = new SwiftCxxBridgedType(functionType.returnType, false)
  const needsSpecialHandling = parametersBridged.some((p) => p.bridged.needsSpecialHandling) || returnBridged.needsSpecialHandling
  const parametersDeclaration = parametersBridged.map((p) => `${p.escapedName}: ${p.bridged.getTypeCode('swift')}`)

  let parametersSwiftToCppImplCode: string
  if (parametersBridged.some((p) => p.bridged.needsSpecialHandling)) {
    parametersSwiftToCppImplCode = `
${parametersBridged.map((p) => p.bridged.parseFromCppToSwift(p.escapedName, 'swift')).join(', ')}
    `.trim()
  } else {
    parametersSwiftToCppImplCode = `
${parametersBridged.map((p) => p.escapedName).join(', ')}
    `.trim()
  }
  let callSwiftToCppImplCode: string
  if (returnBridged.needsSpecialHandling) {
    callSwiftToCppImplCode = `
let __result = closure(${parametersSwiftToCppImplCode})
return ${returnBridged.parseFromSwiftToCpp('__result', 'swift')}
`.trim()
  } else {
    callSwiftToCppImplCode = `
return closure(${parametersSwiftToCppImplCode})
  `.trim()
  }
  let closureCode: string
  if (needsSpecialHandling) {
    closureCode = `
{ (${parametersDeclaration.join(', ')}) -> ${returnBridged.getTypeCode('swift')} in
  ${indent(callSwiftToCppImplCode, '  ')}
}
    `.trim()
  } else {
    closureCode = 'closure'
  }

  let parametersCppToSwiftImplCode: string
  if (parametersBridged.some((p) => p.bridged.needsSpecialHandling)) {
    parametersCppToSwiftImplCode = `
${parametersBridged.map((p) => p.bridged.parseFromCppToSwift(p.escapedName, 'swift')).join(', ')}
    `.trim()
  } else {
    parametersCppToSwiftImplCode = `
${parametersBridged.map((p) => p.escapedName).join(', ')}
    `.trim()
  }
  let callCppToSwiftImplCode: string
  if (returnBridged.needsSpecialHandling) {
    callCppToSwiftImplCode = `
let __result = self.callSync(${parametersCppToSwiftImplCode})
return ${returnBridged.parseFromSwiftToCpp('__result', 'swift')}
`.trim()
  } else {
    callCppToSwiftImplCode = `
return self.callSync(${parametersCppToSwiftImplCode})
  `.trim()
  }

  let swiftParamsToCpp: string
  if (functionType.parameters.length === 1) {
    const first = parametersBridged[0]!
    swiftParamsToCpp = first.bridged.parseFromSwiftToCpp('arguments', 'swift')
  } else {
    swiftParamsToCpp = parametersBridged.map((p, i) => p.bridged.parseFromSwiftToCpp(`arguments.${i}`, 'swift')).join(', ')
  }
  const cppResultToSwift = returnBridged.parseFromCppToSwift('__result', 'swift')

  const makeCallbackFunc = needsSpecialHandling
    ? `bridge.create_${functionType.specializationName}`
    : `${functionType.specializationName}.make`


  const code = `
${createFileMetadataString(`${swiftClassName}.swift`)}

${imports.join('\n')}

public typealias ${functionType.specializationName} = ${bridgeNamespace}.${functionType.specializationName}

extension ${functionType.specializationName}: Callback<(${parameterTypes.join(', ')}), ${returnType}> {
  private typealias bridge = ${bridgeNamespace}

  public func callSync(_ arguments: (${parameterTypes.join(', ')})) -> ${returnType} {
    let __result = bridge.callSync_${functionType.specializationName}(self, ${indent(swiftParamsToCpp, '    ')})
    return ${indent(cppResultToSwift, '    ')}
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
    self = ${makeCallbackFunc}(.init(${indent(closureCode, '    ')}))
  }
}

extension Callback<(${parameterTypes.join(', ')}), ${returnType}> {
  private typealias bridge = ${bridgeNamespace}

  func toCpp() -> ${functionType.specializationName} {
    if let self = self as? ${functionType.specializationName} {
      return self
    } else {
      return ${makeCallbackFunc}(.init({ (${parametersDeclaration.join(', ')}) -> ${returnBridged.getTypeCode('swift')} in
        ${indent(callCppToSwiftImplCode, '        ')}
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
