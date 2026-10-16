import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import { escapeCppName } from '../../helpers.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { GetCodeOptions } from '../../types/Type.js'
import type { SwiftType } from './SwiftType.js'

/** `type` in a `SwiftIndirectType` if `-Swift.h` would pass it wrongly, otherwise `type`. */
export function boxIfNeeded(type: SwiftType): SwiftType {
  if (!type.isCppTriviallyCopyable) return type
  return new SwiftIndirectType(type)
}

/**
 * Boxes a trivially copyable C++ struct or optional, like `std::optional<double>`
 * or a struct of numbers and booleans, in `@_expose(Cxx)` signatures. Swift 6.4
 * passes such values to and from `-Swift.h` in registers, but reads them back
 * with a different layout, so for example an engaged `std::optional` arrives
 * empty or a field reads garbage. The box has a user-provided copy constructor
 * and destructor, so Swift passes it indirectly instead.
 * C++ converts between the value and its box implicitly.
 */
export class SwiftIndirectType implements SwiftType {
  constructor(readonly boxedType: SwiftType) {}

  get kind() {
    return this.boxedType.kind
  }
  get isEquatable() {
    return this.boxedType.isEquatable
  }
  /** The `swift_bridge` alias of the `Indirect<T>` specialization. */
  get specializationName(): string {
    const boxedType = this.boxedType.getCode('c++', { context: 'type-argument' })
    return `Indirect_${escapeCppName(boxedType)}`
  }

  toSwift(cppValue: string): string {
    return this.boxedType.toSwift(`${cppValue}.boxed`)
  }
  fromSwift(swiftValue: string): string {
    const swiftToCppValueCode = this.boxedType.fromSwift(swiftValue)
    return `bridge.${this.specializationName}(${swiftToCppValueCode})`
  }
  get exposedType(): SwiftType {
    return this
  }
  // The user-provided copy constructor makes the box not trivially copyable.
  readonly isCppTriviallyCopyable = false

  getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++': {
        const namespace = NitroConfig.current.getSwiftBridgeNamespace('c++')
        const boxedType = this.boxedType.getCode(language, {
          ...options,
          context: 'type-argument',
        })
        const type = `${namespace}::Indirect<${boxedType}>`
        return options.context === 'parameter' ? `const ${type}&` : type
      }
      case 'swift':
        return `bridge.${this.specializationName}`
      default:
        throw new Error(`Swift boxes cannot be represented in ${language}`)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    const indirectCode = `
/**
 * Boxes a trivially copyable struct or optional, like std::optional<double>.
 * Swift passes such values to and from -Swift.h in registers with a mismatched layout.
 * The user-provided copy constructor and destructor make Swift pass the box indirectly.
 */
template <typename T>
struct Indirect final {
  T boxed;
  Indirect(T boxed): boxed(std::move(boxed)) { }
  Indirect(const Indirect& other): boxed(other.boxed) { }
  Indirect(Indirect&& other): boxed(std::move(other.boxed)) { }
  ~Indirect() { }
  operator T() const & {
    return boxed;
  }
  operator T() && {
    return std::move(boxed);
  }
};
`.trim()
    const boxedType = this.boxedType.getCode('c++', { context: 'type-argument' })
    const indirectAliasCode = `
using ${this.specializationName} = Indirect<${boxedType}>;
`.trim()
    return [
      ...this.boxedType.requiredCppHelpers,
      {
        header: { code: indirectCode, requiredImports: [] },
      },
      {
        header: {
          code: indirectAliasCode,
          requiredImports: this.getRequiredImports('c++', 'declaration'),
        },
      },
    ]
  }
  getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    return this.boxedType.getRequiredImports(language, context)
  }
  getExtraFiles(): SourceFile[] {
    return []
  }
}
