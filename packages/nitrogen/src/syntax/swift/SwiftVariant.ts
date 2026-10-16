import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftVariantType } from './types/SwiftVariantType.js'
import { getImportsCode } from '../getImportCode.js'
import { getSwiftImports } from './getSwiftImports.js'

export function createSwiftVariant(type: SwiftVariantType): SourceFile[] {
  const variantType = type.type
  const swiftEnumName = type.name
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  // Public signatures cannot use the file's private `bridge` alias.
  const cppWrapperType = `${bridgeNamespace}.${type.specializationName}`
  const enumCases = variantType.cases
    .map(([label, v]) => {
      const swiftCaseType = v.getCode('swift', { context: 'property' })
      return `case ${label}(${swiftCaseType})`
    })
    .join('\n')
  const asTypeCases = variantType.cases
    .map(([label]) => {
      return `case .${label}(let value): return value as? T`
    })
    .join('\n')
  const cases = variantType.cases.map(([label], index) => {
    const payload = type.variants[index]
    if (payload == null) {
      throw new Error(`${swiftEnumName}: Case ${label} has no Swift type.`)
    }
    return { label: label, index: index, payload: payload }
  })
  const cppToSwiftCases = cases.map(({ label, index, payload }) => {
    const cppToSwiftPayloadCode = payload.toSwift(`cppValue.get_${index}()`)
    return `
case ${index}:
  self = .${label}(${indent(cppToSwiftPayloadCode, '  ')})
`.trim()
  })
  const swiftToCppCases = cases.map(({ label, payload }) => {
    const swiftToCppPayloadCode = payload.fromSwift('__value')
    return `
case .${label}(let __value):
  return bridge.create_${type.specializationName}(${indent(swiftToCppPayloadCode, '  ')})
`.trim()
  })
  const jsSignature = variantType.variants.map((t) => t.kind).join(' | ')

  const swiftImports = getImportsCode([
    ...getSwiftImports([...variantType.variants, type], 'public'),
    ...getSwiftImports(type.variants, 'internal'),
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'internal' },
    { language: 'swift', name: 'CxxStdlib', access: 'internal' },
  ])

  const swiftCode = `
${createFileMetadataString(`${swiftEnumName}.swift`)}

${swiftImports}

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

public extension ${swiftEnumName} {
  private typealias bridge = ${bridgeNamespace}

  /**
   * Creates a \`${swiftEnumName}\` from its C++ variant.
   */
  init(_ cppValue: ${cppWrapperType}) {
    switch cppValue.index() {
      ${indent(cppToSwiftCases.join('\n'), '      ')}
      default:
        fatalError("Invalid ${swiftEnumName} index: \\(cppValue.index())")
    }
  }

  /**
   * Converts this \`${swiftEnumName}\` to its C++ variant.
   */
  func toCpp() -> ${cppWrapperType} {
    switch self {
      ${indent(swiftToCppCases.join('\n'), '      ')}
    }
  }
}
`.trim()

  return [
    {
      content: swiftCode,
      language: 'swift',
      name: `${swiftEnumName}.swift`,
      platform: 'ios',
      subdirectory: [],
    },
  ]
}
