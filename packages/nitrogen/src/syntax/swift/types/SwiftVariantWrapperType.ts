import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { GetCodeOptions } from '../../types/Type.js'
import type { SwiftType } from './SwiftType.js'
import type { SwiftVariantType } from './SwiftVariantType.js'

/**
 * The `swift_bridge` struct that wraps a `std::variant` in `@_expose(Cxx)`
 * signatures, where `-Swift.h` cannot print a top-level `std::variant`
 * (https://github.com/swiftlang/swift/issues/75865). C++ converts between the
 * wrapper and the `std::variant` implicitly.
 */
export class SwiftVariantWrapperType implements SwiftType {
  constructor(readonly variant: SwiftVariantType) {}

  get kind() {
    return this.variant.kind
  }
  get isEquatable() {
    return this.variant.isEquatable
  }

  toSwift(cppValue: string): string {
    return `${this.variant.name}(${cppValue})`
  }
  fromSwift(swiftValue: string): string {
    return `${swiftValue}.toCpp()`
  }
  get exposedType(): SwiftType {
    return this
  }
  // The wrapper's user-provided copy constructor makes Swift pass it indirectly.
  readonly isCppTriviallyCopyable = false

  getCode(language: Language, options: GetCodeOptions): string {
    const name = this.variant.specializationName
    switch (language) {
      case 'c++': {
        const namespace = NitroConfig.current.getSwiftBridgeNamespace('c++')
        const type = `${namespace}::${name}`
        return options.context === 'parameter' ? `const ${type}&` : type
      }
      case 'swift':
        return `bridge.${name}`
      default:
        throw new Error(`Swift variant wrappers cannot be represented in ${language}`)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return this.variant.requiredCppHelpers
  }
  getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    return this.variant.getRequiredImports(language, context)
  }
  getExtraFiles(): SourceFile[] {
    return []
  }
}
