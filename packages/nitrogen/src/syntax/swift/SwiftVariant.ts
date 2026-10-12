import { createSwiftConverter, getSwiftConverter } from './SwiftConverter.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { capitalizeName, indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftVariantType } from './types/SwiftVariantType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'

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

  const indexCases = variantType.cases.map(
    ([label], index) => `case .${label}: return ${index}`
  )
  const accessors = variantType.cases.map(([label, inner]) => {
    const name = capitalizeName(label)
    const wrapped = wrapSwiftType(inner)
    const parameter = wrapped.canExportToCpp
      ? `_ payload: ${wrapped.getCode('swift')}`
      : '_ pointer: UnsafeRawPointer'
    const load = wrapped.canExportToCpp
      ? ''
      : `let payload = pointer.load(as: ${wrapped.getCode('swift')}.self)`
    return `
  @_spi(NitroCxx)
  public static func initialize${name}(${parameter}, result: UnsafeMutableRawPointer) {
    ${load}
    result.assumingMemoryBound(to: Self.self).initialize(to: Self(.${label}(${wrapped.toSwift('payload')})))
  }

  @_spi(NitroCxx)
  ${
    wrapped.canExportToCpp
      ? `public borrowing func get${name}() -> ${wrapped.getCode('swift')} {
    guard case .${label}(let payload) = value else { preconditionFailure("Invalid variant case") }
    return ${wrapped.fromSwift('payload')}
  }`
      : `public borrowing func copy${name}(_ result: UnsafeMutableRawPointer) {
    guard case .${label}(let payload) = value else { preconditionFailure("Invalid variant case") }
    result.assumingMemoryBound(to: ${wrapped.getCode('swift')}.self).initialize(to: ${wrapped.fromSwift('payload')})
  }`
  }
`.trim()
  })
  const jsSignature = variantType.variants.map((t) => t.kind).join(' | ')

  const swiftImports = variantType.variants
    .flatMap((t) => t.getRequiredImports('swift'))
    .map((i) => `import ${i.name}`)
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

  const cppJSIConverter = `JSIConverter<${variantType.getCode('c++', { fullyQualified: true })}>`
  const swiftConverter = getSwiftConverter(variantType)
  return [
    swiftFile,
    ...createSwiftConverter(
      type.name,
      variantType,
      type,
      `
switch (value.getIndex()) {
${variantType.cases
  .map(
    ([label, inner], index) => `  case ${index}: {
    auto payload = ${
      wrapSwiftType(inner).canExportToCpp
        ? `value.get${capitalizeName(label)}()`
        : `NitroModulesAppleSwift::makeSwiftValue<${wrapSwiftType(inner).getCode('c++')}>([&](void* result) {
      value.copy${capitalizeName(label)}(result);
    })`
    };
    return ${variantType.getCode('c++', { fullyQualified: true })}(std::in_place_index<${index}>, ${getSwiftConverter(inner)}::fromSwift(payload));
  }`
  )
  .join('\n')}
  default: throw std::invalid_argument("Invalid variant index");
}
`.trim(),
      `
switch (value.index()) {
${variantType.cases
  .map(
    ([label, inner], index) => `  case ${index}: {
    auto payload = ${getSwiftConverter(inner)}::toSwift(std::get<${index}>(value));
    return NitroModulesAppleSwift::makeSwiftValue<SwiftType>([&](void* result) {
      ${
        wrapSwiftType(inner).canExportToCpp
          ? `SwiftType::initialize${capitalizeName(label)}(payload, result);`
          : `NitroModulesAppleSwift::withSwiftValue(payload, [&](const void* pointer) {
        SwiftType::initialize${capitalizeName(label)}(pointer, result);
      });`
      }
    });
  }`
  )
  .join('\n')}
  default: throw std::bad_variant_access();
}
`.trim()
    ),
    ...createSwiftJSIConverter({
      name: type.name,
      cppType: type.getCode('c++'),
      forwardDeclaration: type.forwardDeclaration,
      imports: [
        ...variantType.getRequiredImports('c++'),
        {
          name: `SwiftConverter+${type.name}.hpp`,
          language: 'c++',
          space: 'user',
        },
      ],
      fromJSI: `return ${swiftConverter}::toSwift(${cppJSIConverter}::fromJSI(runtime, value));`,
      toJSI: `return ${cppJSIConverter}::toJSI(runtime, ${swiftConverter}::fromSwift(value));`,
      canConvert: `return ${cppJSIConverter}::canConvert(runtime, value);`,
    }),
  ]
}
