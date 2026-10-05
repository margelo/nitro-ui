import { NitroConfig } from '../../config/NitroConfig.js'
import { indent, toLowerCamelCase } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftEnumType } from './types/SwiftEnumType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'

/** Escape UTF-8 bytes, including embedded NULs, without extending an escape. */
function cppStringLiteral(value: string): {
  code: string
  size: number
  ascii: boolean
} {
  const bytes = Buffer.from(value, 'utf8')
  const body = Array.from(bytes, (byte) => {
    if (byte === 0x22 || byte === 0x5c) return `\\${String.fromCharCode(byte)}`
    if (byte >= 0x20 && byte <= 0x7e) return String.fromCharCode(byte)
    return `\\${byte.toString(8).padStart(3, '0')}`
  }).join('')
  return {
    code: `"${body}"`,
    size: bytes.length,
    ascii: bytes.every((byte) => byte < 128),
  }
}

function swiftStringLiteral(value: string): string {
  const body = Array.from(value, (character) => {
    if (character === '"' || character === '\\') return `\\${character}`
    const code = character.codePointAt(0)!
    if (code >= 0xd800 && code <= 0xdfff) {
      throw new Error(
        'Swift enum strings cannot contain unpaired UTF-16 surrogates.',
      )
    }
    if (code < 0x20 || code === 0x7f) return `\\u{${code.toString(16)}}`
    return character
  }).join('')
  return `"${body}"`
}

export function createSwiftEnumBridge(type: SwiftEnumType): SourceFile[] {
  const enumType = type.type
  const enumCases = enumType.enumMembers.map(
    (m) => `case \`${toLowerCamelCase(m.name)}\` = ${m.value}`,
  )
  const initializeCases = enumType.enumMembers.map((m) =>
    `
case ${swiftStringLiteral(m.stringValue)}:
  self = .${toLowerCamelCase(m.name)}
`.trim(),
  )
  const toStringCases = enumType.enumMembers.map((m) =>
    `
case .${toLowerCamelCase(m.name)}:
  return ${swiftStringLiteral(m.stringValue)}
`.trim(),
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
  const invalidValue = `throw std::invalid_argument("Invalid value for ${enumType.enumName}");`
  let fromJSIBody: string
  let toJSIBody: string
  let canConvertBody: string
  if (enumType.jsType === 'union') {
    const matchCases = (result: (value: number) => string) =>
      enumType.enumMembers
        .map((member) => {
          const literal = cppStringLiteral(member.stringValue)
          return `case hashString(${literal.code}):
  if (string == std::string_view(${literal.code}, ${literal.size})) { ${result(member.value)} }
  break;`
        })
        .join('\n')
    fromJSIBody = `
if (!value.isString()) { ${invalidValue} }
const auto string = value.getString(runtime).utf8(runtime);
switch (hashString(string)) {
  ${indent(
    matchCases((raw) => `return ${cppEnumType}::fromRawValue(${raw});`),
    '  ',
  )}
  default: break;
}
${invalidValue}
`.trim()
    canConvertBody = `
if (!value.isString()) return false;
const auto string = value.getString(runtime).utf8(runtime);
switch (hashString(string)) {
  ${indent(
    matchCases(() => 'return true;'),
    '  ',
  )}
  default: break;
}
return false;
`.trim()
    toJSIBody = `
switch (value.getRawValue()) {
  ${indent(
    enumType.enumMembers
      .map((member) => {
        const literal = cppStringLiteral(member.stringValue)
        const factory = literal.ascii
          ? `jsi::String::createFromAscii(runtime, ${literal.code}, ${literal.size})`
          : `jsi::String::createFromUtf8(runtime, reinterpret_cast<const uint8_t*>(${literal.code}), ${literal.size})`
        return `case ${member.value}: return ${factory};`
      })
      .join('\n'),
    '  ',
  )}
  default: [[unlikely]]
    throw std::invalid_argument("Cannot convert ${enumType.enumName} to JS - invalid value: " + std::to_string(value.getRawValue()) + "!");
}
`.trim()
  } else {
    const values = [
      ...new Set(enumType.enumMembers.map((member) => member.value)),
    ]
    const minimum = Math.min(...values)
    const maximum = Math.max(...values)
    // Reject NaN, infinities, and out-of-range values before the integer cast.
    const readInteger = (onInvalid: string) =>
      `
if (!value.isNumber()) { ${onInvalid} }
const double number = value.getNumber();
if (!(number >= ${minimum} && number <= ${maximum})) { ${onInvalid} }
const auto integer = static_cast<int32_t>(number);
if (number != integer) { ${onInvalid} }
`.trim()
    fromJSIBody = `
${readInteger(invalidValue)}
switch (integer) {
  ${indent(values.map((raw) => `case ${raw}: return ${cppEnumType}::fromRawValue(${raw});`).join('\n'), '  ')}
  default: ${invalidValue}
}
`.trim()
    toJSIBody = 'return jsi::Value(value.getRawValue());'
    const isContiguous = maximum - minimum + 1 === values.length
    canConvertBody = `
${readInteger('return false;')}
${
  isContiguous
    ? 'return true;'
    : `switch (integer) {
  ${indent(values.map((raw) => `case ${raw}: return true;`).join('\n'), '  ')}
  default: return false;
}`
}
`.trim()
  }
  return [
    swiftFile,
    ...createSwiftJSIConverter({
      name: type.name,
      cppType: cppEnumType,
      forwardDeclaration: type.forwardDeclaration,
      imports: [
        {
          name: 'NitroModulesCxx/NitroHash.hpp',
          language: 'c++',
          space: 'system',
        },
        {
          name: 'string_view',
          language: 'c++',
          space: 'system',
        },
      ],
      fromJSI: fromJSIBody,
      toJSI: toJSIBody,
      canConvert: canConvertBody,
    }),
  ]
}
