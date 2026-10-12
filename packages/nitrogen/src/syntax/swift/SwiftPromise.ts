import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftPromiseType } from './types/SwiftPromiseType.js'
import { getImportsCode } from '../getImportCode.js'

export function createSwiftPromiseBridge(
  type: SwiftPromiseType
): SourceFile[] {
  const promiseType = type.type
  const swiftClassName = type.specializationName
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')

  const swiftImports = getImportsCode([
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'public' },
    { language: 'swift', name: 'CxxStdlib', access: 'internal' },
    { language: 'swift', name: 'Dispatch', access: 'public' },
    {
      language: 'swift',
      name: `${NitroConfig.current.getIosModuleName()}AppleCxx`,
      access: 'public',
    },
    ...promiseType.getRequiredImports('swift'),
  ])

  const swiftResultType = promiseType.resultingType.getCode('swift', { context: 'type-argument' })
  const bridgedResultType = type.resultingType
  const pendingCall = bridgedResultType.canImportFromCpp
    ? `${swiftClassName}.__pending()`
    : `${bridgeNamespace}.create_${swiftClassName}()`
  const rejectCall = bridgedResultType.canImportFromCpp
    ? 'reject(consuming: error.toCpp())'
    : `bridge.reject_${swiftClassName}(self, error.toCpp())`
  const rejectedListenerCall = bridgedResultType.canImportFromCpp
    ? 'addOnRejectedListener('
    : `bridge.listenRejected_${swiftClassName}(self, `
  let resolveBody: string
  let addOnResolvedListenerBody: string
  if (bridgedResultType.kind === 'void') {
    // Resolve without a payload.
    resolveBody = 'resolve()'
    addOnResolvedListenerBody = `
addOnResolvedListener(.init { () -> Void in
  listener(())
})
`.trim()
  } else {
    // Resolve a payload, either directly or through borrowed Swift storage.
    if (bridgedResultType.canImportFromCpp) {
      resolveBody = `resolve(consuming: ${bridgedResultType.fromSwift('result')})`
      addOnResolvedListenerBody = `
addOnResolvedListener(.init { (value: ${bridgedResultType.getCode('swift', { context: 'type-argument' })}) -> Void in
  listener(${bridgedResultType.toSwift('value')})
})
`.trim()
    } else {
      resolveBody = `
withUnsafePointer(to: ${bridgedResultType.fromSwift('result')}) { (pointer: UnsafePointer<${bridgedResultType.getCode('swift', { context: 'type-argument' })}>) -> Void in
  bridge.resolve_${swiftClassName}(self, pointer)
}
`.trim()
      // Swift drops nullability annotations from std::function template parameters.
      addOnResolvedListenerBody = `
bridge.listen_${swiftClassName}(self, .init { (pointer: UnsafeRawPointer?) -> Void in
  let value = pointer!.load(as: ${bridgedResultType.getCode('swift', { context: 'value' })}.self)
  listener(${bridgedResultType.toSwift('value')})
})
`.trim()
    }
  }

  let resolveFunction: string
  // TODO: Move these factories into core once Swift can infer their concrete
  // C++ specialization from an existential Promise<T> return type. The constrained
  // extensions below currently provide shorthand calls such as `.async { ... }`.
  let resolvedFunction = ''
  let addOnResolvedListenerFunction: string
  if (promiseType.resultingType.kind === 'void') {
    // It's a void specialization
    resolveFunction = `
public func resolve(result: ()) {
  ${indent(resolveBody, '  ')}
}
`.trim()
    addOnResolvedListenerFunction = `
public func addOnResolvedListener(_ listener: @escaping @Sendable (()) -> Void) {
  ${indent(addOnResolvedListenerBody, '  ')}
}
`.trim()
    resolvedFunction = `
public static func resolved() -> Self {
  let promise = ${swiftClassName}.pending()
  promise.resolve(result: ())
  return promise
}
`.trim()
  } else {
    resolveFunction = `
public func resolve(result: ${swiftResultType}) {
  ${indent(resolveBody, '  ')}
}
`.trim()
    addOnResolvedListenerFunction = `
public func addOnResolvedListener(_ listener: @escaping @Sendable (${swiftResultType}) -> Void) {
  ${indent(addOnResolvedListenerBody, '  ')}
}
`.trim()
    resolvedFunction = `
public static func resolved(with result: ${swiftResultType}) -> Self {
  let promise = ${swiftClassName}.pending()
  promise.resolve(result: result)
  return promise
}
`.trim()
  }

  const swiftCode = `
${createFileMetadataString(`${swiftClassName}.swift`)}

${swiftImports}

public typealias ${swiftClassName} = ${bridgeNamespace}.${swiftClassName}

extension ${swiftClassName}: Promise {
  public typealias T = ${swiftResultType}
  private typealias bridge = ${bridgeNamespace}

  ${indent(resolveFunction, '  ')}
  public func reject(error: any Error) {
    ${rejectCall}
  }

  ${indent(addOnResolvedListenerFunction, '  ')}
  public func addOnRejectedListener(_ listener: @escaping @Sendable (any Error) -> Void) {
    ${rejectedListenerCall}.init { (exceptionPtr: std.exception_ptr) -> Void in
      listener(RuntimeError.from(cppError: exceptionPtr))
    })
  }
}

extension ${swiftClassName}: @unchecked Sendable {}

extension Promise<${swiftResultType}> where Self == ${swiftClassName} {
  public static func pending() -> Self {
    return ${pendingCall}
  }

  ${indent(resolvedFunction, '  ')}
  public static func rejected(with error: any Error) -> Self {
    let promise = ${swiftClassName}.pending()
    promise.reject(error: error)
    return promise
  }

  public static func \`async\`(
    _ priority: TaskPriority? = nil,
    _ run: sending @escaping @isolated(any) () async throws -> ${swiftResultType}
  ) -> Self {
    let promise = ${swiftClassName}.pending()
    Task(priority: priority) { () async -> Void in
      do {
        promise.resolve(result: try await run())
      } catch {
        promise.reject(error: error)
      }
    }
    return promise
  }

  public static func parallel(
    _ queue: DispatchQueue = .global(),
    _ run: @escaping @Sendable () throws -> ${swiftResultType}
  ) -> Self {
    let promise = ${swiftClassName}.pending()
    queue.async { () -> Void in
      do {
        promise.resolve(result: try run())
      } catch {
        promise.reject(error: error)
      }
    }
    return promise
  }
}

extension Promise<${swiftResultType}> {
  func toCpp() -> ${swiftClassName} {
    if let self = self as? ${swiftClassName} {
      return self
    } else {
      let promise = ${swiftClassName}.pending()
      self.addOnResolvedListener { (result: ${swiftResultType}) -> Void in
        promise.resolve(result: result)
      }
      self.addOnRejectedListener { (error: any Error) -> Void in
        promise.reject(error: error)
      }
      return promise
    }
  }
}
`.trim()

  const sourceFiles: SourceFile[] = [
    {
      content: swiftCode,
      language: 'swift',
      name: `${swiftClassName}.swift`,
      platform: 'ios',
      subdirectory: [],
    },
  ]

  return sourceFiles
}
