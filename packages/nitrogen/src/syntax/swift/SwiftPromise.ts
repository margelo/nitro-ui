import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import { ErrorType } from '../types/ErrorType.js'
import { PromiseType } from '../types/PromiseType.js'
import { SwiftCxxBridgedType } from './SwiftCxxBridgedType.js'

export function createSwiftPromiseBridge(
  promiseType: PromiseType
): SourceFile {
  const swiftClassName = promiseType.specializationName
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')

  const requiredImports = promiseType
    .getRequiredImports('swift')
    .map((i) => `import ${i.name}`)
  requiredImports.push('import NitroModulesAppleSwift')
  requiredImports.push('import CxxStdlib')
  requiredImports.push('import Dispatch')
  requiredImports.push(`import ${NitroConfig.current.getIosModuleName()}AppleCxx`)
  const imports = requiredImports.filter(isNotDuplicate)

  const resultingType = promiseType.resultingType.getCode('swift')
  const bridgedError = new SwiftCxxBridgedType(new ErrorType(), true)

  let resolveFunc: string
  let resolvedFunc = ''
  let addOnResolvedListenerFunc: string
  if (promiseType.resultingType.kind === "void") {
    // It's a void specialization
    resolveFunc = `
public func resolve(result: ()) {
  self.resolve()
}`.trim()
    addOnResolvedListenerFunc = `
public func addOnResolvedListener(_ listener: @escaping @Sendable (()) -> Void) {
  self.addOnResolvedListener(.init {
    listener(())
  })
}`.trim()
    resolvedFunc = `
public static func resolved() -> Self {
  return ${swiftClassName}.resolved()
}`.trim()
  } else {
    const bridgedResult = new SwiftCxxBridgedType(promiseType.resultingType, true)
    resolveFunc = `
public func resolve(result: ${resultingType}) {
  self.resolve(consuming: ${indent(bridgedResult.parseFromSwiftToCpp('result', 'swift'), '  ')})
}`.trim()
    addOnResolvedListenerFunc = `
public func addOnResolvedListener(_ listener: @escaping @Sendable (${resultingType}) -> Void) {
  self.addOnResolvedListener(.init { result in
    listener(${indent(bridgedResult.parseFromCppToSwift('result', 'swift'), '    ')})
  })
}`.trim()
    resolvedFunc = `
public static func resolved(with result: ${resultingType}) -> Self {
  let promise = ${swiftClassName}.pending()
  promise.resolve(result: result)
  return promise
}`.trim()
  }

  const code = `
${createFileMetadataString(`${swiftClassName}.swift`)}

${imports.join('\n')}

public typealias ${swiftClassName} = ${bridgeNamespace}.${swiftClassName}

extension ${swiftClassName}: Promise<${resultingType}> {
  private typealias bridge = ${bridgeNamespace}

  ${indent(resolveFunc, '  ')}
  public func reject(error: any Error) {
    self.reject(consuming: ${indent(bridgedError.parseFromSwiftToCpp('error', 'swift'), '    ')})
  }

  ${indent(addOnResolvedListenerFunc, '  ')}
  public func addOnRejectedListener(_ listener: @escaping @Sendable (any Error) -> Void) {
    self.addOnRejectedListener(.init { exceptionPtr in
      listener(${indent(bridgedError.parseFromCppToSwift('exceptionPtr', 'swift'), '      ')})
    })
  }
}

extension ${swiftClassName}: @unchecked Sendable {}

extension Promise<${resultingType}> where Self == ${swiftClassName} {
  public static func pending() -> Self {
    return ${swiftClassName}.pending()
  }

  ${indent(resolvedFunc, '  ')}
  public static func rejected(with error: any Error) -> Self {
    let promise = ${swiftClassName}.pending()
    promise.reject(error: error)
    return promise
  }

  public static func \`async\`(
    _ priority: TaskPriority? = nil,
    _ run: sending @escaping @isolated(any) () async throws -> ${resultingType}
  ) -> Self {
    let promise = ${swiftClassName}.pending()
    Task(priority: priority) {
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
    _ run: @escaping @Sendable () throws -> ${resultingType}
  ) -> Self {
    let promise = ${swiftClassName}.pending()
    queue.async {
      do {
        promise.resolve(result: try run())
      } catch {
        promise.reject(error: error)
      }
    }
    return promise
  }
}

extension Promise<${resultingType}> {
  private typealias bridge = ${bridgeNamespace}

  func toCpp() -> ${swiftClassName} {
    if let self = self as? ${swiftClassName} {
      return self
    } else {
      let promise = ${swiftClassName}.pending()
      self.addOnResolvedListener { result in
        promise.resolve(result: result)
      }
      self.addOnRejectedListener { error in
        promise.reject(error: error)
      }
      return promise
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
