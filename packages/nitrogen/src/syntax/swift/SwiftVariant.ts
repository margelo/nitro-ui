import { createSwiftConverter, getSwiftConverter } from './SwiftConverter.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { capitalizeName, indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftVariantType } from './types/SwiftVariantType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'
import { getImportsCode } from '../getImportCode.js'
import { getSwiftImports } from './getSwiftImports.js'
import { SwiftBorrowedPointerType } from './types/SwiftBorrowedPointerType.js'
import { SwiftOutPointerType } from './types/SwiftOutPointerType.js'
import type { SwiftType } from './types/SwiftType.js'

export function createSwiftVariant(type: SwiftVariantType): SourceFile[] {
  const variantType = type.type
  const swiftEnumName = variantType.getAliasName('swift')
  const imports = getSwiftImports(variantType.variants, 'public')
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

  const indexCases = variantType.cases.map(
    ([label], index) => `case .${label}: return ${index}`
  )
  // C++ initializes the variant in Swift storage. Payloads that Swift cannot
  // export cross through pointers.
  const storage = new SwiftOutPointerType(type)
  const payloads = variantType.cases.map(([label, inner]) => {
    const wrapped = wrapSwiftType(inner)
    let parameterType: SwiftType
    let returnType: SwiftType
    if (wrapped.canExportToCpp) {
      parameterType = wrapped
      returnType = wrapped
    } else {
      parameterType = new SwiftBorrowedPointerType(wrapped)
      returnType = new SwiftOutPointerType(wrapped)
    }
    return {
      label: label,
      name: capitalizeName(label),
      type: inner,
      parameterType: parameterType,
      returnType: returnType,
    }
  })
  const accessors = payloads.map(
    ({ label, name, parameterType, returnType }) => {
      let accessor: string
      if (returnType instanceof SwiftOutPointerType) {
        imports.push(...getSwiftImports([returnType.pointee], 'internal'))
        const payloadStorageType = returnType.getCode('swift', {
          context: 'parameter',
        })
        const copyCode = returnType.initialize(
          'swift',
          'result',
          returnType.fromSwift('payload')
        )
        accessor = `
public borrowing func copy${name}(_ result: ${payloadStorageType}) {
  guard case .${label}(let payload) = value else { preconditionFailure("Invalid variant case") }
  ${copyCode}
}
`.trim()
      } else {
        imports.push(...getSwiftImports([returnType], 'public'))
        accessor = `
public borrowing func get${name}() -> ${returnType.getCode('swift', { context: 'return' })} {
  guard case .${label}(let payload) = value else { preconditionFailure("Invalid variant case") }
  return ${returnType.fromSwift('payload')}
}
`.trim()
      }
      const payloadType = parameterType.getCode('swift', { context: 'property' })
      const storageType = storage.getCode('swift', { context: 'parameter' })
      const initializeCode = storage.initialize(
        'swift',
        'result',
        `Self(.${label}(${parameterType.toSwift('payload')}))`
      )
      return `
@_spi(NitroCxx)
public static func initialize${name}(_ payload: ${payloadType}, result: ${storageType}) {
  ${initializeCode}
}

@_spi(NitroCxx)
${accessor}
`.trim()
    }
  )
  const jsSignature = variantType.variants.map((t) => t.kind).join(' | ')

  const swiftImports = getImportsCode(imports)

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

// Raw Swift storage keeps associated values containing imported C++ types exportable.
@_expose(Cxx)
public struct ${swiftEnumName}_cxx {
  let value: ${swiftEnumName}

  init(_ value: ${swiftEnumName}) {
    self.value = value
  }

  public var index: Int {
    switch value {
      ${indent(indexCases.join('\n'), '      ')}
    }
  }

  ${indent(accessors.join('\n\n'), '  ')}
}
`.trim()

  const swiftFile: SourceFile = {
    content: swiftCode,
    language: 'swift',
    name: `${swiftEnumName}.swift`,
    platform: 'ios',
    subdirectory: [],
  }

  const cppVariantType = variantType.getCode('c++', {
    context: 'value',
    fullyQualified: true,
  })
  const swiftToCppCases = payloads.map(({ name, type, returnType }, index) => {
    let payload: string
    if (returnType instanceof SwiftOutPointerType) {
      payload = returnType.allocate('c++', {
        storage: 'result',
        body: (pointer) => `value.copy${name}(${pointer});`,
      })
    } else {
      payload = `value.get${name}()`
    }
    return `
case ${index}: {
  auto payload = ${indent(payload, '  ')};
  return ${cppVariantType}(std::in_place_index<${index}>, ${getSwiftConverter(type)}::fromSwift(payload));
}
`.trim()
  })
  const cppToSwiftCases = payloads.map(
    ({ name, type, parameterType }, index) => {
      const getInitializeCode = (pointer: string): string => {
        const initializeCode = `SwiftType::initialize${name}(payload, ${pointer});`
        if (parameterType instanceof SwiftBorrowedPointerType) {
          // The borrowed pointer shadows the payload.
          return parameterType.borrow('c++', {
            value: 'payload',
            pointer: 'payload',
            body: initializeCode,
          })
        }
        return initializeCode
      }
      const swiftValue = storage.allocate('c++', {
        storage: 'result',
        body: getInitializeCode,
      })
      return `
case ${index}: {
  auto payload = ${getSwiftConverter(type)}::toSwift(std::get<${index}>(value));
  return ${indent(swiftValue, '  ')};
}
`.trim()
    }
  )
  const swiftToCppConverterCode = `
switch (value.getIndex()) {
  ${indent(swiftToCppCases.join('\n'), '  ')}
  default: throw std::invalid_argument("Invalid variant index");
}
`.trim()
  const cppToSwiftConverterCode = `
switch (value.index()) {
  ${indent(cppToSwiftCases.join('\n'), '  ')}
  default: throw std::bad_variant_access();
}
`.trim()
  const cppJSIConverter = `JSIConverter<${cppVariantType}>`
  const swiftConverter = getSwiftConverter(variantType)
  const jsToSwiftConverterCode = `return ${swiftConverter}::toSwift(${cppJSIConverter}::fromJSI(runtime, value));`
  const swiftToJSConverterCode = `return ${cppJSIConverter}::toJSI(runtime, ${swiftConverter}::fromSwift(value));`
  const jsCanConvertCode = `return ${cppJSIConverter}::canConvert(runtime, value);`
  return [
    swiftFile,
    ...createSwiftConverter({
      name: type.name,
      cppType: variantType,
      swiftType: type,
      fromSwift: swiftToCppConverterCode,
      toSwift: cppToSwiftConverterCode,
    }),
    ...createSwiftJSIConverter({
      name: type.name,
      cppType: type.getCode('c++', { context: 'value' }),
      forwardDeclaration: type.forwardDeclaration,
      imports: [
        ...variantType.getRequiredImports('c++'),
        {
          language: 'c++',
          declaration: { name: `SwiftConverter+${type.name}.hpp`, space: 'user' },
        },
      ],
      fromJSI: jsToSwiftConverterCode,
      toJSI: swiftToJSConverterCode,
      canConvert: jsCanConvertCode,
    }),
  ]
}
