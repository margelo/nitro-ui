import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftCallbackType } from './types/SwiftCallbackType.js'
import { getImportsCode } from '../getImportCode.js'
import { getSwiftImports } from './getSwiftImports.js'

export function createSwiftCallbackBridge(
  type: SwiftCallbackType
): SourceFile[] {
  const swiftClassName = type.specializationName
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const swiftParameterTypes = type.type.parameters.map((parameter) =>
    parameter.getCode('swift', { context: 'type-argument' })
  )
  const swiftReturnType = type.type.returnType.getCode('swift', { context: 'return' })
  const swiftBridgedReturnType = type.returnType.getCode('swift', { context: 'return' })
  const swiftAsyncResultType = type.asyncResult.getCode('swift', { context: 'return' })
  const swiftResultType = `bridge.${type.syncResult.specializationName}`
  const isVoid = type.returnType.kind === 'void'
  const needsResultPointer = type.needsResultPointer
  const needsAdapter = type.needsAdapter
  const swiftArguments = type.parameters.map((parameter, index) => {
    let argument = `arguments.${index}`
    if (type.parameters.length === 1) argument = 'arguments'
    return { parameter, argument: parameter.fromSwift(argument) }
  })
  const swiftAdapterParameterArguments = swiftArguments.map(
    ({ parameter, argument }) => {
      if (parameter.canImportFromCpp) return argument
      return parameter.escapedName
    }
  )
  const swiftAdapterArguments = ['self', ...swiftAdapterParameterArguments]
  const cppToSwiftErrorCode = `
if __result.hasError() {
  throw RuntimeError.from(cppError: __result.error())
}
`.trim()
  let swiftToCppCallSyncCode: string
  if (needsResultPointer) {
    const callSyncArguments = [...swiftAdapterArguments, 'result.baseAddress!']
    const swiftResult = type.returnType.toSwift('value')
    swiftToCppCallSyncCode = `
return try withUnsafeTemporaryAllocation(of: ${swiftBridgedReturnType}.self, capacity: 1) { (result: UnsafeMutableBufferPointer<${swiftBridgedReturnType}>) -> Return in
  let __result = bridge.callSync_${swiftClassName}(${callSyncArguments.join(', ')})
  ${indent(cppToSwiftErrorCode, '  ')}
  let value = result.baseAddress!.move()
  return ${swiftResult}
}
`.trim()
  } else {
    let cppToSwiftReturnCode = ''
    if (!isVoid) {
      const swiftResult = type.returnType.toSwift('__result.copyValue()')
      cppToSwiftReturnCode = `
return ${swiftResult}
`.trim()
    }
    swiftToCppCallSyncCode = `
let __result = bridge.callSync_${swiftClassName}(${swiftAdapterArguments.join(', ')})
${cppToSwiftErrorCode}
${cppToSwiftReturnCode}
`.trim()
  }

  let swiftToCppCallAsyncCode: string
  let swiftToCppCallAndForgetCode: string
  let callingConvention: string
  if (needsAdapter) {
    // Capturing self in pointer closures around C++ adapters consumes it in
    // Swift's ownership model.
    callingConvention = ''
    swiftToCppCallAsyncCode = `
return bridge.callAsync_${swiftClassName}(${swiftAdapterArguments.join(', ')})
`.trim()
    swiftToCppCallAndForgetCode = `
bridge.callAndForget_${swiftClassName}(${swiftAdapterArguments.join(', ')})
`.trim()
  } else {
    callingConvention = 'borrowing '
    const swiftCallArguments = swiftArguments.map(({ argument }) => argument)
    swiftToCppCallAsyncCode = `
return __callAsync(${swiftCallArguments.join(', ')})
`.trim()
    swiftToCppCallAndForgetCode = `
__callAndForget(${swiftCallArguments.join(', ')})
`.trim()
  }

  // Each pointer borrows its argument for this invocation only.
  const reversedSwiftArguments = swiftArguments.toReversed()
  for (const { parameter, argument } of reversedSwiftArguments) {
    if (parameter.canImportFromCpp) continue
    const swiftParameterType = parameter.getCode('swift', { context: 'type-argument' })
    swiftToCppCallSyncCode = `
return try withUnsafePointer(to: ${argument}) { (${parameter.escapedName}: UnsafePointer<${swiftParameterType}>) -> Return in
  ${indent(swiftToCppCallSyncCode, '  ')}
}
`.trim()
    swiftToCppCallAsyncCode = `
return withUnsafePointer(to: ${argument}) { (${parameter.escapedName}: UnsafePointer<${swiftParameterType}>) -> AsyncResult in
  ${indent(swiftToCppCallAsyncCode, '  ')}
}
`.trim()
    swiftToCppCallAndForgetCode = `
return withUnsafePointer(to: ${argument}) { (${parameter.escapedName}: UnsafePointer<${swiftParameterType}>) -> Void in
  ${indent(swiftToCppCallAndForgetCode, '  ')}
}
`.trim()
  }

  const swiftClosureArguments = type.parameters.map((parameter) => {
    let argument = parameter.escapedName
    if (!parameter.canImportFromCpp) {
      const swiftParameterType = parameter.getCode('swift', { context: 'type-argument' })
      argument = `${parameter.escapedName}!.load(as: ${swiftParameterType}.self)`
    }
    return parameter.toSwift(argument)
  })
  const closureParameterDeclarations = type.parameters.map((parameter) => {
    let swiftParameterType = parameter.getCode('swift', { context: 'type-argument' })
    if (!parameter.canImportFromCpp) {
      swiftParameterType = 'UnsafeRawPointer?'
    }
    return `${parameter.escapedName}: ${swiftParameterType}`
  })
  if (needsResultPointer) {
    closureParameterDeclarations.unshift('result: UnsafeMutableRawPointer?')
  }
  const closureInvocation = `try closure(${swiftClosureArguments.join(', ')})`
  let cppToSwiftClosureCode: string
  if (isVoid) {
    cppToSwiftClosureCode = `
${closureInvocation}
return ${swiftResultType}.withValue()
`.trim()
  } else {
    const convertedValue = type.returnType.fromSwift('value')
    if (needsResultPointer) {
      cppToSwiftClosureCode = `
let value = ${closureInvocation}
result!.assumingMemoryBound(to: ${swiftBridgedReturnType}.self).initialize(to: ${convertedValue})
return ${swiftResultType}.withValue()
`.trim()
    } else {
      cppToSwiftClosureCode = `
let value = ${closureInvocation}
return ${swiftResultType}.withValue(${convertedValue})
`.trim()
    }
  }
  const swiftToCppInitializerCode = `
self = bridge.create_${swiftClassName}(.init { (${closureParameterDeclarations.join(', ')}) -> ${swiftResultType} in
  do {
    ${indent(cppToSwiftClosureCode, '    ')}
  } catch {
    return ${swiftResultType}.withError(error.toCpp())
  }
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

  public ${callingConvention}func callSync(_ arguments: Arguments) throws -> Return {
    ${indent(swiftToCppCallSyncCode, '    ')}
  }
  public ${callingConvention}func callAsync(_ arguments: Arguments) -> AsyncResult {
    ${indent(swiftToCppCallAsyncCode, '    ')}
  }
  public ${callingConvention}func callAndForget(_ arguments: Arguments) {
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
