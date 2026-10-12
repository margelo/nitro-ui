import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftVariantType } from './types/SwiftVariantType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'
import { getImportCode } from '../getImportCode.js'

export function createSwiftVariant(type: SwiftVariantType): SourceFile[] {
  const variantType = type.type
  const swiftEnumName = variantType.getAliasName('swift')
  const enumCases = variantType.cases
    .map(([label, v]) => {
      const swiftCaseType = v.getCode('swift')
      return `case ${label}(${swiftCaseType})`
    })
    .join('\n')
  const asTypeCases = variantType.cases
    .map(([label]) => {
      return `case .${label}(let value): return value as? T`
    })
    .join('\n')

  const jsSignature = variantType.variants.map((t) => t.kind).join(' | ')

  const swiftImports = variantType.variants
    .flatMap((t) => t.getRequiredImports('swift'))
    .map((i) => getImportCode(i))
    .filter(isNotDuplicate)

  const swiftCode = `
${createFileMetadataString(`${swiftEnumName}.swift`)}

${swiftImports.join('\n')}

/**
 * A Swift enum with associated values representing a Variant/Union type.
 * JS type: \`${jsSignature}\`
 */
@frozen
public enum ${swiftEnumName} {
  ${indent(enumCases, '  ')}
}

public extension ${swiftEnumName} {
  func asType<T>(_ type: T.Type = T.self) -> T? {
    switch self {
      ${indent(asTypeCases, '      ')}
    }
  }
  func isType<T>(_ type: T.Type = T.self) -> Bool {
    return self.asType(type) != nil
  }
}

// Swift's C++ header cannot export enum cases containing imported C++ values yet.
// Keep the payload private to Swift until Variant JSI conversion is implemented.
@_expose(Cxx)
public struct ${swiftEnumName}_cxx {
  let value: ${swiftEnumName}

  init(_ value: ${swiftEnumName}) {
    self.value = value
  }
}
`.trim()

  const swiftFile: SourceFile = {
    content: swiftCode,
    language: 'swift',
    name: `${swiftEnumName}.swift`,
    platform: 'ios',
    subdirectory: [],
  }

  const cppUnsupportedConversionBody =
    'throw std::runtime_error("Variant JSI conversion is not yet implemented");'
  return [
    swiftFile,
    ...createSwiftJSIConverter({
      name: type.name,
      cppType: type.getCode('c++'),
      forwardDeclaration: type.forwardDeclaration,
      imports: [],
      fromJSI: cppUnsupportedConversionBody,
      toJSI: cppUnsupportedConversionBody,
      canConvert: cppUnsupportedConversionBody,
    }),
  ]
}
