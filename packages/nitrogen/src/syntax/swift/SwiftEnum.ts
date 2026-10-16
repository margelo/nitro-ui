import { indent, toLowerCamelCase } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftEnumType } from './types/SwiftEnumType.js'
import { getImportsCode } from '../getImportCode.js'
import { getSwiftImports } from './getSwiftImports.js'

export function createSwiftEnumBridge(type: SwiftEnumType): SourceFile[] {
  const enumType = type.type
  const enumName = enumType.enumName
  const cppEnumType = type.getCode('swift', { context: 'value' })
  const enumCases = enumType.enumMembers.map(
    (m) => `case \`${toLowerCamelCase(m.name)}\` = ${m.value}`,
  )
  const initializeCases = enumType.enumMembers.map((m) =>
    `
case "${m.stringValue}":
  self = .${toLowerCamelCase(m.name)}
`.trim(),
  )
  const toStringCases = enumType.enumMembers.map((m) =>
    `
case .${toLowerCamelCase(m.name)}:
  return "${m.stringValue}"
`.trim(),
  )
  const swiftImports = getImportsCode(getSwiftImports([type], 'public'))

  const swiftCode = `
${createFileMetadataString(`${enumName}.swift`)}

${swiftImports}

/**
 * Represents the JS ${enumType.jsType} \`${enumName}\`.
 */
@frozen
public enum ${enumName}: Int32, Sendable {
  ${indent(enumCases.join('\n'), '  ')}
}

public extension ${enumName} {
  /**
   * Get a ${enumName} for the given String value, or
   * return \`nil\` if the given value was invalid/unknown.
   */
  init?(fromString string: String) {
    switch string {
      ${indent(initializeCases.join('\n'), '      ')}
      default:
        return nil
    }
  }

  /**
   * Get the String value this ${enumName} represents.
   */
  var stringValue: String {
    switch self {
      ${indent(toStringCases.join('\n'), '      ')}
    }
  }
}

public extension ${enumName} {
  /**
   * Creates a \`${enumName}\` from its C++ enum, which has the same raw values.
   */
  init(_ cppValue: ${cppEnumType}) {
    self.init(rawValue: cppValue.rawValue)!
  }

  /**
   * Converts this \`${enumName}\` to its C++ enum.
   */
  func toCpp() -> ${cppEnumType} {
    return ${cppEnumType}(rawValue: self.rawValue)!
  }
}
`.trim()

  return [
    {
      content: swiftCode,
      language: 'swift',
      name: `${enumName}.swift`,
      platform: 'ios',
      subdirectory: [],
    },
  ]
}
