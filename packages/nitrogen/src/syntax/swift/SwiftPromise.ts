import { NitroConfig } from '../../config/NitroConfig.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import { PromiseType } from '../types/PromiseType.js'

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
  requiredImports.push(`import ${NitroConfig.current.getIosModuleName()}AppleCxx`)
  const imports = requiredImports.filter(isNotDuplicate)

  const resultingType = promiseType.resultingType.getCode('swift')
  const resultingTypeParameter = promiseType.resultingType.kind === "void" ? '()' : resultingType

  const code = `
${createFileMetadataString(`${swiftClassName}.swift`)}

${imports.join('\n')}

public typealias ${swiftClassName} = ${bridgeNamespace}.${swiftClassName}

extension ${swiftClassName}: Promise<${resultingType}> {
  private typealias bridge = ${bridgeNamespace}

  public func resolve(result: ${resultingTypeParameter}) {
    fatalError("Not yet implemented!")
  }
  public func reject(error: any Error) {
    fatalError("Not yet implemented!")
  }

  public func addOnResolvedListener(_ listener: @escaping (${resultingTypeParameter}) -> Void) {
    fatalError("Not yet implemented!")
  }
  public func addOnRejectedListener(_ listener: @escaping (any Error) -> Void) {
    fatalError("Not yet implemented!")
  }
}

extension ${swiftClassName}: @unchecked Sendable {}

extension Promise<${resultingType}> where Self == ${swiftClassName} {
  public static func \`async\`(_ run: sending @escaping @isolated(any) () async throws -> ${resultingType}) -> Self {
    let promise = Self.pending()
    Task {
      do {
        promise.resolve(result: try await run())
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
      fatalError("Not yet implemented!")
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
