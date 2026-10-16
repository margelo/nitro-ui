import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { GetCodeOptions } from '../../types/Type.js'
import type { SwiftHybridObjectType } from './SwiftHybridObjectType.js'
import type { SwiftType } from './SwiftType.js'

/**
 * Points to a HybridObject's Swift `_cxx` wrapper and transfers one retain to
 * the receiver. Both languages use the class's `toUnsafe()` and
 * `fromUnsafe(pointer:)`.
 */
export class SwiftRetainedPointerType implements SwiftType {
  readonly kind = 'unsafe-void-pointer'
  readonly isEquatable = false
  readonly requiredCppHelpers: CppHelper[] = []

  constructor(readonly pointee: SwiftHybridObjectType) {}

  fromSwift(swiftValue: string): string {
    return this.retain(`${swiftValue}.getCxxWrapper()`)
  }
  toSwift(cppValue: string): string {
    return this.pointee.getImplementation(this.take('swift', cppValue))
  }
  get exposedType(): SwiftType {
    return this
  }
  readonly isCppTriviallyCopyable = true

  /** Retains a `_cxx` `wrapper` and returns its opaque pointer. */
  retain(wrapper: string): string {
    return `${wrapper}.toUnsafe()`
  }

  /** Takes over the retain behind `pointer` and returns its `_cxx` wrapper. */
  take(language: 'swift' | 'c++', pointer: string): string {
    const wrapperName = this.pointee.name
    switch (language) {
      case 'swift':
        return `${wrapperName}.fromUnsafe(pointer: ${pointer})`
      case 'c++':
        return `${this.pointee.moduleName}::${wrapperName}::fromUnsafe(${pointer})`
    }
  }

  getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        switch (options.context) {
          case 'value':
          case 'type-argument':
            return 'void*'
          default:
            // Swift imports signature pointers as non-optional.
            return 'void* NON_NULL'
        }
      default:
        throw new Error(`Swift pointers cannot be represented in ${language}`)
    }
  }

  // The code that reads or writes the pointee requires its declarations.
  getRequiredImports(): SourceImport[] {
    return []
  }
  getExtraFiles(): SourceFile[] {
    return []
  }
}
