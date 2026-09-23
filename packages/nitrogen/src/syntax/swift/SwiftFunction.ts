import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { FunctionType } from '../types/FunctionType.js'
import { PromiseType } from '../types/PromiseType.js'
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

  const parametersCppToSwift = parametersBridged
    .map((p) => p.bridged.parseFromCppToSwift(p.escapedName, 'swift'))
    .join(', ')

  function getInvocationAdapter(target: string): string {
    const call = `${target}(${parametersCppToSwift})`
    if (returnBridged.needsSpecialHandling) {
      return `
let __result = ${call}
return ${returnBridged.parseFromSwiftToCpp('__result', 'swift')}
`.trim()
    }
    return `return ${call}`
  }

  // Consume the initializer's owned closure while keeping adapter captures immutable.
  let closureCode: string
  if (needsSpecialHandling) {
    closureCode = `
{ [closure = consume closure] (${parametersDeclaration.join(', ')}) -> ${returnBridged.getTypeCode('swift')} in
  ${indent(getInvocationAdapter('closure'), '  ')}
}
    `.trim()
  } else {
    closureCode = 'consume closure'
  }

  const swiftParamsToCpp = ['self']
  if (functionType.parameters.length === 1) {
    const first = parametersBridged[0]!
    swiftParamsToCpp.push(first.bridged.parseFromSwiftToCpp('arguments', 'swift'))
  } else {
    swiftParamsToCpp.push(...parametersBridged.map((p, i) => p.bridged.parseFromSwiftToCpp(`arguments.${i}`, 'swift')))
  }

  let callSyncCode: string
  if (functionType.returnType.kind === "void") {
    callSyncCode = `bridge.callSync_${functionType.specializationName}(${swiftParamsToCpp.join(', ')})`
  } else {
    const cppResultToSwift = returnBridged.parseFromCppToSwift('__result', 'swift')
    callSyncCode = `
let __result = bridge.callSync_${functionType.specializationName}(${swiftParamsToCpp.join(', ')})
return ${cppResultToSwift}
    `.trim()
  }
  const promise = new PromiseType(functionType.returnType)
  const promiseBridged = new SwiftCxxBridgedType(promise)
  const cppResultToSwift = promiseBridged.parseFromCppToSwift('__result', 'swift')
  const callAsyncCode = `
let __result = bridge.callAsync_${functionType.specializationName}(${swiftParamsToCpp.join(', ')})
return ${cppResultToSwift}
  `.trim()
  const callAndForgetCode = `bridge.callAndForget_${functionType.specializationName}(${swiftParamsToCpp.join(', ')})`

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
    ${indent(callSyncCode, '    ')}
  }

  public func callAndForget(_ arguments: (${parameterTypes.join(', ')})) {
    ${indent(callAndForgetCode, '    ')}
  }

  public func callAsync(_ arguments: (${parameterTypes.join(', ')})) -> Promise<${returnType}> {
    ${indent(callAsyncCode, '    ')}
  }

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
        ${indent(getInvocationAdapter('self.callSync'), '        ')}
      }))
    }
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
