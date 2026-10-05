import { NitroConfig } from '../../config/NitroConfig.js'
import { indent, toLowerCamelCase } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftEnumType } from './types/SwiftEnumType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'

export function createSwiftEnumBridge(type: SwiftEnumType): SourceFile[] {
  const enumType = type.type
  const enumCases = enumType.enumMembers.map(
    (m) => `case \`${toLowerCamelCase(m.name)}\` = ${m.value}`
  )
  const initializeCases = enumType.enumMembers.map((m) =>
    `
case "${m.stringValue}":
  self = .${toLowerCamelCase(m.name)}
`.trim()
  )
  const toStringCases = enumType.enumMembers.map((m) =>
    `
case .${toLowerCamelCase(m.name)}:
  return "${m.stringValue}"
`.trim()
  )

  const swiftCode = `
${createFileMetadataString(`${enumType.enumName}.swift`)}

import ${NitroConfig.current.getIosModuleName()}AppleCxx

/**
 * Represents the JS ${enumType.jsType} \`${enumType.enumName}\`.
 */
@_expose(Cxx)
public enum ${enumType.enumName}: Int32, Sendable {
  ${indent(enumCases.join('\n'), '  ')}

  public static func fromRawValue(_ value: Int32) -> Self {
    return Self(rawValue: value)!
  }
}

public extension ${enumType.enumName} {
  /**
   * Get a ${enumType.enumName} for the given String value, or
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
   * Get the String value this ${enumType.enumName} represents.
   */
  var stringValue: String {
    switch self {
      ${indent(toStringCases.join('\n'), '      ')}
    }
  }
}
`.trim()

  const swiftFile: SourceFile = {
    content: swiftCode,
    language: 'swift',
    name: `${enumType.enumName}.swift`,
    platform: 'ios',
    subdirectory: [],
  }

  const cppEnumType = type.getCode('c++')
  const cppBackingEnumType = enumType.getCode('c++', { fullyQualified: true })
  const fromJSIBody = `
if (!JSIConverter<${cppBackingEnumType}>::canConvert(runtime, value)) {
  throw std::invalid_argument("Invalid value for ${enumType.enumName}");
}
return ${cppEnumType}::fromRawValue(static_cast<int32_t>(JSIConverter<${cppBackingEnumType}>::fromJSI(runtime, value)));
`.trim()
  return [
    swiftFile,
    ...createSwiftJSIConverter({
      name: type.name,
      cppType: cppEnumType,
      forwardDeclaration: type.forwardDeclaration,
      imports: [],
      fromJSI: fromJSIBody,
      toJSI: `return JSIConverter<${cppBackingEnumType}>::toJSI(runtime, static_cast<${cppBackingEnumType}>(value.getRawValue()));`,
      canConvert: `return JSIConverter<${cppBackingEnumType}>::canConvert(runtime, value);`,
    }),
  ]
}
