import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftCallbackType } from './types/SwiftCallbackType.js'
import { getImportsCode } from '../getImportCode.js'

export function createSwiftCallbackBridge(
  type: SwiftCallbackType
): SourceFile[] {
  // Passing self through an imported C++ adapter inside a pointer closure
  // consumes it in Swift's ownership model. Direct C++ calls can borrow self.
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
  let callSyncBody: string
  let callAsyncBody: string
  let callAndForgetBody: string
  let initializerBody: string
  if (!needsAdapter) {
    // Swift can call the C++ specialization directly.
    const swiftCallArguments = swiftArguments
      .map(({ argument }) => argument)
      .join(', ')
    const callSync = `__callSync(${swiftCallArguments})`
    callSyncBody = `return ${type.returnType.toSwift(callSync)}`
    callAsyncBody = `return __callAsync(${swiftCallArguments})`
    callAndForgetBody = `__callAndForget(${swiftCallArguments})`

    const closureParameterDeclarations = type.parameters.map(
      (parameter) => `${parameter.escapedName}: ${parameter.getCode('swift')}`
    )
    const closureArguments = type.parameters.map((parameter) =>
      parameter.toSwift(`${parameter.escapedName}`)
    )
    const closureInvocation = `closure(${closureArguments.join(', ')})`
    let closureBody = type.returnType.fromSwift(closureInvocation)
    if (!isVoid) closureBody = `return ${closureBody}`
    initializerBody = `
self = Self.make(.init { (${closureParameterDeclarations.join(', ')}) -> ${swiftBridgedReturnType} in
  ${indent(closureBody, '  ')}
})
`.trim()
  } else {
    // Swift-native values cross the C++ adapter signatures through borrowed pointers.
    const swiftAdapterArguments = [
      'self',
      ...swiftArguments.map(({ parameter, argument }) => {
        if (parameter.canImportFromCpp) return argument
        return `${parameter.escapedName}`
      }),
    ]

    if (needsResultPointer) {
      const callSyncArguments = [
        ...swiftAdapterArguments,
        'result.baseAddress!',
      ]
      callSyncBody = `
return withUnsafeTemporaryAllocation(of: ${swiftBridgedReturnType}.self, capacity: 1) { (result: UnsafeMutableBufferPointer<${swiftBridgedReturnType}>) -> Return in
  bridge.callSync_${swiftClassName}(${callSyncArguments.join(', ')})
  let value = result.baseAddress!.move()
  return ${type.returnType.toSwift('value')}
}
`.trim()
    } else {
      const callSync = `bridge.callSync_${swiftClassName}(${swiftAdapterArguments.join(', ')})`
      callSyncBody = `return ${type.returnType.toSwift(callSync)}`
    }

    callAsyncBody = `return bridge.callAsync_${swiftClassName}(${swiftAdapterArguments.join(', ')})`
    callAndForgetBody = `bridge.callAndForget_${swiftClassName}(${swiftAdapterArguments.join(', ')})`

    // Each pointer borrows its argument for this invocation only.
    for (const { parameter, argument } of swiftArguments.toReversed()) {
      if (parameter.canImportFromCpp) continue
      callSyncBody = `
return withUnsafePointer(to: ${argument}) { (${parameter.escapedName}: UnsafePointer<${parameter.getCode('swift')}>) -> Return in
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
    const swiftClosureParameterDeclarations = type.parameters.map(
      (p) =>
        `${p.escapedName}: ${p.canImportFromCpp ? p.getCode('swift') : 'UnsafeRawPointer?'}`
    )
    const swiftClosureReturnType = needsResultPointer
      ? 'Void'
      : swiftBridgedReturnType
    if (needsResultPointer)
      swiftClosureParameterDeclarations.unshift(
        'result: UnsafeMutableRawPointer?'
      )
    const swiftClosureInvocation = `closure(${swiftClosureArguments.join(', ')})`
    let swiftClosureBody = type.returnType.fromSwift(swiftClosureInvocation)
    if (needsResultPointer) {
      swiftClosureBody = `
let value = ${swiftClosureBody}
result!.assumingMemoryBound(to: ${swiftBridgedReturnType}.self).initialize(to: value)
`.trim()
    } else if (!isVoid) {
      swiftClosureBody = `return ${swiftClosureBody}`
    }
    initializerBody = `
self = bridge.create_${swiftClassName}(.init { (${swiftClosureParameterDeclarations.join(', ')}) -> ${swiftClosureReturnType} in
  ${indent(swiftClosureBody, '  ')}
})
`.trim()
  }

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

  public ${needsAdapter ? '' : 'borrowing '}func callSync(_ arguments: Arguments) -> Return {
    ${indent(callSyncBody, '    ')}
  }
  public ${needsAdapter ? '' : 'borrowing '}func callAsync(_ arguments: Arguments) -> AsyncResult {
    ${indent(callAsyncBody, '    ')}
  }
  public ${needsAdapter ? '' : 'borrowing '}func callAndForget(_ arguments: Arguments) {
    ${indent(callAndForgetBody, '    ')}
  }
  public init(_ closure: @escaping (${swiftParameterTypes.join(', ')}) -> Return) {
    ${indent(initializerBody, '    ')}
  }
}

extension Callback<(${swiftParameterTypes.join(', ')}), ${swiftReturnType}> where Self == ${swiftClassName} {
  /// Creates a native callback from an escaping Swift closure.
  public static func native(_ closure: @escaping (${swiftParameterTypes.join(', ')}) -> ${swiftReturnType}) -> Self {
    return Self(closure)
  }
}

extension Callback<(${swiftParameterTypes.join(', ')}), ${swiftReturnType}> {
  func toCpp() -> ${swiftClassName} {
    if let value = self as? ${swiftClassName} {
      return value
    }
    return ${swiftClassName} { (${swiftClosureParameterDeclarations.join(', ')}) -> ${swiftReturnType} in
      self.callSync((${swiftClosureParameterNames.join(', ')}))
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
