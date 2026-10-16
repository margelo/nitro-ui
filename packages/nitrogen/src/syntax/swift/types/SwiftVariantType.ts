import type { GetCodeOptions } from '../../types/Type.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile } from '../../SourceFile.js'
import { VariantType } from '../../types/VariantType.js'
import { createSwiftVariant } from '../SwiftVariant.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { escapeCppName } from '../../helpers.js'
import type { SourceImport } from '../../SourceFile.js'
import { indent } from '../../../utils.js'
import { getSwiftBridgeImports } from '../getSwiftImports.js'
import type { SwiftType } from './SwiftType.js'
import { SwiftVariantWrapperType } from './SwiftVariantWrapperType.js'

export class SwiftVariantType extends VariantType implements SwiftType {
  override readonly variants: SwiftType[]

  constructor(readonly type: VariantType) {
    const variants = type.variants.map(wrapSwiftType)
    super(variants, type.aliasName)
    this.variants = variants
  }

  /** The Swift enum of this variant. */
  get name(): string {
    return this.type.getAliasName('swift')
  }
  /** The `swift_bridge` struct that wraps the `std::variant`. */
  get specializationName(): string {
    return escapeCppName(this.getCode('c++', { context: 'value' }))
  }

  override getExtraFiles(): SourceFile[] {
    return [
      ...this.variants.flatMap((v) => v.getExtraFiles()),
      ...createSwiftVariant(this),
    ]
  }

  toSwift(cppValue: string): string {
    return this.exposedType.toSwift(
      `bridge.${this.specializationName}(${cppValue})`
    )
  }
  fromSwift(swiftValue: string): string {
    const swiftToCppWrapperCode = this.exposedType.fromSwift(swiftValue)
    return `bridge.unwrap_${this.specializationName}(${swiftToCppWrapperCode})`
  }
  get exposedType(): SwiftType {
    return new SwiftVariantWrapperType(this)
  }
  get isCppTriviallyCopyable(): boolean {
    return this.variants.every((v) => v.isCppTriviallyCopyable)
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'swift':
        // The raw std::variant, which Swift can hold and pass but not inspect.
        return `bridge.${this.specializationName}.Variant`
      default:
        return super.getCode(language, options)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    const name = this.specializationName
    const variantType = this.getCode('c++', { context: 'value' })
    const getters = this.variants.map((variant, index) => {
      const type = variant.getCode('c++', { context: 'return' })
      return `
inline ${type} get_${index}() const noexcept {
  return std::get<${index}>(variant);
}
`.trim()
    })
    // `return value;` cannot convert to the wrapper, so construct it explicitly.
    const factories = this.variants.map((variant) => {
      const type = variant.getCode('c++', { context: 'value' })
      return `
inline ${name} create_${name}(${type} value) noexcept {
  return ${name}(std::move(value));
}
`.trim()
    })
    const wrapperCode = `
/**
 * Wraps \`${variantType}\`, which Swift cannot inspect or use at the top level of
 * \`@_expose(Cxx)\` signatures (https://github.com/swiftlang/swift/issues/75865).
 * Swift passes trivially copyable values to and from -Swift.h in registers with a
 * mismatched layout. The user-provided copy constructor and destructor make Swift
 * pass the wrapper indirectly instead.
 */
struct ${name} final {
  using Variant = ${variantType};
  Variant variant;
  ${name}(Variant variant): variant(std::move(variant)) { }
  ${name}(const ${name}& other): variant(other.variant) { }
  ${name}(${name}&& other): variant(std::move(other.variant)) { }
  ~${name}() { }
  operator Variant() const & noexcept {
    return variant;
  }
  operator Variant() && noexcept {
    return std::move(variant);
  }
  inline size_t index() const noexcept {
    return variant.index();
  }
  ${indent(getters.join('\n'), '  ')}
};
${factories.join('\n')}
inline ${name}::Variant unwrap_${name}(${name} wrapper) noexcept {
  return std::move(wrapper.variant);
}
`.trim()
    return [
      ...this.variants.flatMap((v) => v.requiredCppHelpers),
      {
        header: {
          code: wrapperCode,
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
          ...this.variants.flatMap((v) =>
            v.getRequiredImports(language, context)
          ),
          {
            language: language,
            declaration: { name: 'variant', space: 'system' },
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
