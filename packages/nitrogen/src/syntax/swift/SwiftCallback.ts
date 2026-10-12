import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftCallbackType } from './types/SwiftCallbackType.js'
import { getImportsCode } from '../getImportCode.js'

export function createSwiftCallbackBridge(
  type: SwiftCallbackType
): SourceFile[] {
  const swiftClassName = type.specializationName
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const swiftParameterTypes = type.type.parameters.map((parameter) =>
    parameter.getCode('swift')
  )
  const swiftReturnType = type.type.returnType.getCode('swift')
  const swiftBridgedReturnType = type.returnType.getCode('swift')
  const isVoid = type.returnType.kind === 'void'
  const needsResultPointer = type.needsResultPointer
  const needsAdapter = type.needsAdapter
  const swiftArguments = type.parameters.map((parameter, index) => {
    let argument = `arguments.${index}`
    if (type.parameters.length === 1) argument = 'arguments'
    return { parameter, argument: parameter.fromSwift(argument) }
  })
  const swiftAdapterArguments = [
    'self',
    ...swiftArguments.map(({ parameter, argument }) =>
      parameter.canImportFromCpp ? argument : parameter.escapedName
    ),
  ]
  const swiftResultType = `bridge.${type.syncResult.specializationName}`
  const checkError = `
if __result.hasError() {
  throw RuntimeError.from(cppError: __result.error())
}
`.trim()
  let callSyncBody: string
  if (needsResultPointer) {
    const callSyncArguments = [...swiftAdapterArguments, 'result.baseAddress!']
    callSyncBody = `
return try withUnsafeTemporaryAllocation(of: ${swiftBridgedReturnType}.self, capacity: 1) { (result: UnsafeMutableBufferPointer<${swiftBridgedReturnType}>) -> Return in
  let __result = bridge.callSync_${swiftClassName}(${callSyncArguments.join(', ')})
  ${indent(checkError, '  ')}
  let value = result.baseAddress!.move()
  return ${type.returnType.toSwift('value')}
}
`.trim()
  } else {
    callSyncBody = `
let __result = bridge.callSync_${swiftClassName}(${swiftAdapterArguments.join(', ')})
${checkError}
${isVoid ? '' : `return ${type.returnType.toSwift('__result.copyValue()')}`}
`.trim()
  }

  const swiftCallArguments = swiftArguments
    .map(({ argument }) => argument)
    .join(', ')
  let callAsyncBody = needsAdapter
    ? `return bridge.callAsync_${swiftClassName}(${swiftAdapterArguments.join(', ')})`
    : `return __callAsync(${swiftCallArguments})`
  let callAndForgetBody = needsAdapter
    ? `bridge.callAndForget_${swiftClassName}(${swiftAdapterArguments.join(', ')})`
    : `__callAndForget(${swiftCallArguments})`

  // Each pointer borrows its argument for this invocation only.
  for (const { parameter, argument } of swiftArguments.toReversed()) {
    if (parameter.canImportFromCpp) continue
    callSyncBody = `
return try withUnsafePointer(to: ${argument}) { (${parameter.escapedName}: UnsafePointer<${parameter.getCode('swift')}>) -> Return in
  ${indent(callSyncBody, '  ')}
}
`.trim()
    callAsyncBody = `
return withUnsafePointer(to: ${argument}) { (${parameter.escapedName}: UnsafePointer<${parameter.getCode('swift')}>) -> AsyncResult in
  ${indent(callAsyncBody, '  ')}
}
`.trim()
    callAndForgetBody = `
return withUnsafePointer(to: ${argument}) { (${parameter.escapedName}: UnsafePointer<${parameter.getCode('swift')}>) -> Void in
  ${indent(callAndForgetBody, '  ')}
}
`.trim()
  }

  const swiftClosureArguments = type.parameters.map((p) =>
    p.toSwift(
      p.canImportFromCpp
        ? p.escapedName
        : `${p.escapedName}!.load(as: ${p.getCode('swift')}.self)`
    )
  )
  const closureParameterDeclarations = type.parameters.map(
    (p) =>
      `${p.escapedName}: ${p.canImportFromCpp ? p.getCode('swift') : 'UnsafeRawPointer?'}`
  )
  if (needsResultPointer)
    closureParameterDeclarations.unshift('result: UnsafeMutableRawPointer?')
  const closureInvocation = `try closure(${swiftClosureArguments.join(', ')})`
  let closureBody: string
  if (isVoid) {
    closureBody = `${closureInvocation}\nreturn ${swiftResultType}.withValue()`
  } else {
    closureBody = `let value = ${closureInvocation}`
    const convertedValue = type.returnType.fromSwift('value')
    if (needsResultPointer) {
      closureBody += `\nresult!.assumingMemoryBound(to: ${swiftBridgedReturnType}.self).initialize(to: ${convertedValue})`
      closureBody += `\nreturn ${swiftResultType}.withValue()`
    } else {
      closureBody += `\nreturn ${swiftResultType}.withValue(${convertedValue})`
    }
  }
  const initializerBody = `
self = bridge.create_${swiftClassName}(.init { (${closureParameterDeclarations.join(', ')}) -> ${swiftResultType} in
  do {
    ${indent(closureBody, '    ')}
  } catch {
    return ${swiftResultType}.withError(error.toCpp())
  }
})
`.trim()

  const swiftClosureParameterNames = type.parameters.map(
    (parameter) => `${parameter.escapedName}`
  )
  const swiftClosureParameterDeclarations = type.type.parameters.map(
    (parameter, index) => `param${index}: ${parameter.getCode('swift')}`
  )
  const swiftImports = getImportsCode([
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'public' },
    { language: 'swift', name: 'CxxStdlib', access: 'internal' },
    {
      language: 'swift',
      name: `${NitroConfig.current.getIosModuleName()}AppleCxx`,
      access: 'public',
    },
    ...type.type.getRequiredImports('swift'),
  ])
  const swiftCode = `
${createFileMetadataString(`${swiftClassName}.swift`)}

${swiftImports}

public typealias ${swiftClassName} = ${bridgeNamespace}.${swiftClassName}

extension ${swiftClassName}: Callback {
  public typealias Arguments = (${swiftParameterTypes.join(', ')})
  public typealias Return = ${swiftReturnType}
  public typealias AsyncResult = ${type.asyncResult.getCode('swift')}
  private typealias bridge = ${bridgeNamespace}

  public func callSync(_ arguments: Arguments) throws -> Return {
    ${indent(callSyncBody, '    ')}
  }
  public ${needsAdapter ? '' : 'borrowing '}func callAsync(_ arguments: Arguments) -> AsyncResult {
    ${indent(callAsyncBody, '    ')}
  }
  public ${needsAdapter ? '' : 'borrowing '}func callAndForget(_ arguments: Arguments) {
    ${indent(callAndForgetBody, '    ')}
  }
  public init(_ closure: @escaping (${swiftParameterTypes.join(', ')}) throws -> Return) {
    ${indent(initializerBody, '    ')}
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
