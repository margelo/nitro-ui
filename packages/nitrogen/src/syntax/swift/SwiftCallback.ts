import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftCallbackType } from './types/SwiftCallbackType.js'
import { getImportsCode } from '../getImportCode.js'
import { getSwiftImports } from './getSwiftImports.js'
import {
  createSwiftCatchBody,
  createSwiftResultBody,
} from './SwiftMethodHelpers.js'

/** The callback's arguments, converted from the Swift `arguments` tuple to C++. */
function getSwiftToCppArguments(type: SwiftCallbackType): string[] {
  const parameters = type.parameters
  return parameters.map((parameter, index) => {
    let argument = `arguments.${index}`
    if (parameters.length === 1) argument = 'arguments'
    return parameter.fromSwift(argument)
  })
}

interface SwiftSyncCallOptions {
  type: SwiftCallbackType
  bridgeFunction: string
}

/** Calls a C++ callback synchronously and rethrows its error in Swift. */
function createSwiftSyncCallCode({
  type,
  bridgeFunction,
}: SwiftSyncCallOptions): string {
  const callArguments = ['self', ...getSwiftToCppArguments(type)]
  const swiftToCppCallCode = `bridge.${bridgeFunction}(${callArguments.join(', ')})`
  if (type.returnType.kind === 'void') {
    return `
let __result = ${swiftToCppCallCode}
if __result.hasError() {
  throw RuntimeError.from(cppError: __result.error())
}
`.trim()
  }
  // The Result is not used afterwards, so its value is moved out instead of copied.
  const cppToSwiftResultCode = type.returnType.toSwift('__result.moveValue()')
  return `
var __result = ${swiftToCppCallCode}
if __result.hasError() {
  throw RuntimeError.from(cppError: __result.error())
}
return ${cppToSwiftResultCode}
`.trim()
}

export function createSwiftCallbackBridge(
  type: SwiftCallbackType
): SourceFile[] {
  const swiftClassName = type.specializationName
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const swiftParameterTypes = type.type.parameters.map((parameter) =>
    parameter.getCode('swift', { context: 'type-argument' })
  )
  const swiftReturnType = type.type.returnType.getCode('swift', { context: 'return' })
  const swiftAsyncResultType = `${bridgeNamespace}.${type.asyncResult.specializationName}`
  const swiftResultType = `bridge.${type.syncResult.specializationName}`
  const isVoid = type.returnType.kind === 'void'
  const callArguments = ['self', ...getSwiftToCppArguments(type)]
  const swiftToCppCallSyncCode = createSwiftSyncCallCode({
    type: type,
    bridgeFunction: `callSync_${swiftClassName}`,
  })
  const swiftToCppCallAsyncCode = `
return bridge.callAsync_${swiftClassName}(${callArguments.join(', ')})
`.trim()
  const swiftToCppCallAndForgetCode = `
bridge.callAndForget_${swiftClassName}(${callArguments.join(', ')})
`.trim()

  const closureParameterDeclarations = type.parameters.map(
    (parameter) =>
      `${parameter.escapedName}: ${parameter.getCode('swift', { context: 'type-argument' })}`
  )
  const swiftClosureArguments = type.parameters.map((parameter) =>
    parameter.toSwift(parameter.escapedName)
  )
  const cppToSwiftClosureCode = createSwiftResultBody({
    invocation: `try closure(${swiftClosureArguments.join(', ')})`,
    returnType: type.returnType,
    resultType: swiftResultType,
    returnsVoid: isVoid,
  })
  const cppToSwiftClosureBody = createSwiftCatchBody(
    cppToSwiftClosureCode,
    swiftResultType
  )
  const swiftToCppInitializerCode = `
self = bridge.create_${swiftClassName}(.init { (${closureParameterDeclarations.join(', ')}) -> ${swiftResultType} in
  ${indent(cppToSwiftClosureBody, '  ')}
})
`.trim()

  const swiftClosureParameterNames = type.parameters.map(
    (parameter) => parameter.escapedName
  )
  const swiftClosureParameterDeclarations = type.type.parameters.map(
    (parameter, index) => {
      const swiftParameterType = parameter.getCode('swift', { context: 'type-argument' })
      return `param${index}: ${swiftParameterType}`
    }
  )
  const publicSwiftTypes = [type.type, type, type.asyncResult]
  const wrappedSwiftTypes = [
    type.returnType,
    ...type.parameters,
    type.syncResult,
  ]
  const swiftImports = getImportsCode([
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'public' },
    { language: 'swift', name: 'CxxStdlib', access: 'internal' },
    ...getSwiftImports(publicSwiftTypes, 'public'),
    ...getSwiftImports(wrappedSwiftTypes, 'internal'),
  ])
  const swiftCode = `
${createFileMetadataString(`${swiftClassName}.swift`)}

${swiftImports}

public typealias ${swiftClassName} = ${bridgeNamespace}.${swiftClassName}

extension ${swiftClassName}: Callback {
  public typealias Arguments = (${swiftParameterTypes.join(', ')})
  public typealias Return = ${swiftReturnType}
  public typealias AsyncResult = ${swiftAsyncResultType}
  private typealias bridge = ${bridgeNamespace}

  public borrowing func callSync(_ arguments: Arguments) throws -> Return {
    ${indent(swiftToCppCallSyncCode, '    ')}
  }
  public borrowing func callAsync(_ arguments: Arguments) -> AsyncResult {
    ${indent(swiftToCppCallAsyncCode, '    ')}
  }
  public borrowing func callAndForget(_ arguments: Arguments) {
    ${indent(swiftToCppCallAndForgetCode, '    ')}
  }
  public init(_ closure: @escaping (${swiftParameterTypes.join(', ')}) throws -> Return) {
    ${indent(swiftToCppInitializerCode, '    ')}
  }
}

extension Callback<(${swiftParameterTypes.join(', ')}), ${swiftReturnType}> where Self == ${swiftClassName} {
  /// Creates a native callback from an escaping Swift closure.
  public static func native(_ closure: @escaping (${swiftParameterTypes.join(', ')}) throws -> ${swiftReturnType}) -> Self {
    return Self(closure)
  }
}

extension Callback<(${swiftParameterTypes.join(', ')}), ${swiftReturnType}> {
  func toCpp() -> ${swiftClassName} {
    if let value = self as? ${swiftClassName} {
      return value
    }
    return ${swiftClassName} { (${swiftClosureParameterDeclarations.join(', ')}) -> ${swiftReturnType} in
      try self.callSync((${swiftClosureParameterNames.join(', ')}))
    }
  }
}
`.trim()
  const sourceFiles: SourceFile[] = [
    {
      name: `${swiftClassName}.swift`,
      content: swiftCode,
      language: 'swift',
      platform: 'ios',
      subdirectory: [],
    },
  ]

  return sourceFiles
}

/** Conforms the borrowed bridge type of an `Inline<...>` parameter to `InlineCallback`. */
export function createSwiftInlineCallbackBridge(
  type: SwiftCallbackType
): SourceFile[] {
  const swiftStructName = type.inlineSpecializationName
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const swiftParameterTypes = type.type.parameters.map((parameter) =>
    parameter.getCode('swift', { context: 'type-argument' })
  )
  const swiftReturnType = type.type.returnType.getCode('swift', { context: 'return' })
  const swiftToCppCallCode = createSwiftSyncCallCode({
    type: type,
    bridgeFunction: `call_${swiftStructName}`,
  })
  const publicSwiftTypes = [type.type, type]
  const wrappedSwiftTypes = [
    type.returnType,
    ...type.parameters,
    type.syncResult,
  ]
  const swiftImports = getImportsCode([
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'public' },
    { language: 'swift', name: 'CxxStdlib', access: 'internal' },
    ...getSwiftImports(publicSwiftTypes, 'public'),
    ...getSwiftImports(wrappedSwiftTypes, 'internal'),
  ])
  const swiftCode = `
${createFileMetadataString(`${swiftStructName}.swift`)}

${swiftImports}

public typealias ${swiftStructName} = ${bridgeNamespace}.${swiftStructName}

extension ${swiftStructName}: InlineCallback {
  public typealias Arguments = (${swiftParameterTypes.join(', ')})
  public typealias Return = ${swiftReturnType}
  public typealias Escaped = ${type.specializationName}
  private typealias bridge = ${bridgeNamespace}

  public func callAsFunction(_ arguments: Arguments) throws -> Return {
    ${indent(swiftToCppCallCode, '    ')}
  }
}
`.trim()
  return [
    {
      name: `${swiftStructName}.swift`,
      content: swiftCode,
      language: 'swift',
      platform: 'ios',
      subdirectory: [],
    },
  ]
}
