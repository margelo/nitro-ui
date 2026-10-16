import type { CppHelper } from '../../c++/CppHelper.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { escapeCppName } from '../../helpers.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import { OptionalType } from '../../types/OptionalType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { indent } from '../../../utils.js'
import { getSwiftBridgeImports } from '../getSwiftImports.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import { boxIfNeeded } from './SwiftIndirectType.js'
import type { SwiftType } from './SwiftType.js'

/** Whether a Swift expression is a plain name, so reading it twice costs nothing. */
function isIdentifier(expression: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(expression)
}

export class SwiftOptionalType extends OptionalType implements SwiftType {
  override readonly wrappingType: SwiftType

  constructor(readonly type: OptionalType) {
    const wrappingType = wrapSwiftType(type.wrappingType)
    super(wrappingType)
    this.wrappingType = wrappingType
  }

  /** The `swift_bridge` alias of the `std::optional`. */
  get specializationName(): string {
    return escapeCppName(this.getCode('c++', { context: 'value' }))
  }

  toSwift(cppValue: string): string {
    const alias = this.specializationName
    if (isIdentifier(cppValue)) {
      const cppToSwiftValueCode = this.wrappingType.toSwift(
        `bridge.get_${alias}(${cppValue})`
      )
      return `bridge.has_value_${alias}(${cppValue}) ? ${cppToSwiftValueCode} : nil`
    }
    const swiftOptionalType = this.type.getCode('swift', { context: 'value' })
    const cppOptionalType = this.getCode('swift', { context: 'value' })
    const cppToSwiftValueCode = this.wrappingType.toSwift(
      `bridge.get_${alias}(__optional)`
    )
    return `
{ (__optional: ${cppOptionalType}) -> ${swiftOptionalType} in
  return bridge.has_value_${alias}(__optional) ? ${indent(cppToSwiftValueCode, '  ')} : nil
}(${cppValue})
`.trim()
  }
  fromSwift(swiftValue: string): string {
    const alias = this.specializationName
    const swiftOptionalType = this.type.getCode('swift', { context: 'value' })
    const cppOptionalType = this.getCode('swift', { context: 'value' })
    const swiftToCppValueCode = this.wrappingType.fromSwift('__unwrapped')
    return `
{ (__optional: ${swiftOptionalType}) -> ${cppOptionalType} in
  if let __unwrapped = __optional {
    return bridge.create_${alias}(${indent(swiftToCppValueCode, '    ')})
  } else {
    return .init()
  }
}(${swiftValue})
`.trim()
  }
  get exposedType(): SwiftType {
    return boxIfNeeded(this)
  }
  get isCppTriviallyCopyable(): boolean {
    return this.wrappingType.isCppTriviallyCopyable
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'swift':
        return `bridge.${this.specializationName}`
      default:
        return super.getCode(language, options)
    }
  }

  override getExtraFiles(): SourceFile[] {
    return this.wrappingType.getExtraFiles()
  }

  get requiredCppHelpers(): CppHelper[] {
    const alias = this.specializationName
    const optionalType = this.getCode('c++', { context: 'value' })
    const valueType = this.wrappingType.getCode('c++', { context: 'value' })
    const returnType = this.wrappingType.getCode('c++', { context: 'return' })
    // create_ takes the value by value, so the temporary Swift passes moves in.
    // Swift reads the value through get_ instead of `.value` or `.pointee`, which
    // read garbage in Release builds (https://github.com/swiftlang/swift/issues/84848).
    const optionalHelpersCode = `
using ${alias} = ${optionalType};
inline ${alias} create_${alias}(${valueType} value) noexcept {
  return ${alias}(std::move(value));
}
inline bool has_value_${alias}(const ${alias}& optional) noexcept {
  return optional.has_value();
}
inline ${returnType} get_${alias}(const ${alias}& optional) noexcept {
  return *optional;
}
`.trim()
    return [
      ...this.wrappingType.requiredCppHelpers,
      {
        header: {
          code: optionalHelpersCode,
          requiredImports: this.getRequiredImports('c++', 'declaration'),
        },
      },
    ]
  }

  override getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    const imports: SourceImport[] = []
    switch (language) {
      case 'c++':
        imports.push(
          ...this.wrappingType.getRequiredImports(language, context),
          {
            language: language,
            declaration: { name: 'optional', space: 'system' },
          }
        )
        break
      case 'swift':
        imports.push(...getSwiftBridgeImports())
        break
    }
    return imports
  }
}
