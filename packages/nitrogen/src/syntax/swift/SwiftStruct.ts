import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftStructType } from './types/SwiftStructType.js'
import { getImportsCode } from '../getImportCode.js'
import { getSwiftImports } from './getSwiftImports.js'

export function createSwiftStructBridge(
  swiftType: SwiftStructType
): SourceFile[] {
  const structType = swiftType.type
  const structName = structType.structName
  const cppStructType = swiftType.getCode('swift', { context: 'value' })
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const swiftProperties = structType.properties.map(
    (p) => `public let ${p.escapedName}: ${p.getCode('swift', { context: 'property' })}`
  )
  const swiftInitializerParameters = structType.properties
    .map((p) => `${p.escapedName}: ${p.getCode('swift', { context: 'property' })}`)
    .join(', ')
  const swiftPropertyInitializers = structType.properties.map(
    (p) => `self.${p.escapedName} = ${p.escapedName}`
  )
  // C++ struct members are SWIFT_PRIVATE, so Swift reads them with a `__` prefix.
  const cppToSwiftArguments = swiftType.properties.map((p) => {
    const value = p.toSwift(`cppValue.__${p.escapedName}`)
    return `${p.escapedName}: ${value}`
  })
  const swiftToCppArguments = swiftType.properties.map((p) =>
    p.fromSwift(`self.${p.escapedName}`)
  )
  const swiftImports = getImportsCode([
    ...getSwiftImports([...structType.properties, swiftType], 'public'),
    ...getSwiftImports(swiftType.properties, 'internal'),
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'internal' },
    { language: 'swift', name: 'CxxStdlib', access: 'internal' },
  ])
  const swiftFile: SourceFile = {
    name: `${structName}.swift`,
    language: 'swift',
    platform: 'ios',
    subdirectory: [],
    content: `
${createFileMetadataString(`${structName}.swift`)}

${swiftImports}

public struct ${structName} {
  ${indent(swiftProperties.join('\n'), '  ')}

  public init(${swiftInitializerParameters}) {
    ${indent(swiftPropertyInitializers.join('\n'), '    ')}
  }
}

public extension ${structName} {
  private typealias bridge = ${bridgeNamespace}

  /**
   * Creates a \`${structName}\` from its C++ struct.
   */
  init(_ cppValue: ${cppStructType}) {
    self.init(
      ${indent(cppToSwiftArguments.join(',\n'), '      ')}
    )
  }

  /**
   * Converts this \`${structName}\` to its C++ struct.
   */
  func toCpp() -> ${cppStructType} {
    return ${cppStructType}(
      ${indent(swiftToCppArguments.join(',\n'), '      ')}
    )
  }
}
`.trim(),
  }
  return [swiftFile]
}
