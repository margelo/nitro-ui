import type { SourceImport } from '../../SourceFile.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { Type } from '../../types/Type.js'

/**
 * How generated Swift uses a type through C++ interop. `getCode('c++')` is the
 * shared C++ type; `getCode('swift')` spells that C++ type in Swift
 * (`std.string`, `bridge.std__vector_double_`), where `bridge` is the current
 * module's `swift_bridge` namespace that every emitter declares in scope.
 * Protocols use the unwrapped `Type`.
 */
export interface SwiftType extends Type {
  readonly requiredCppHelpers: CppHelper[]
  /** Header imports may forward-declare types; implementations need their definitions. */
  getRequiredImports(
    language: Language,
    context?: 'declaration' | 'implementation'
  ): SourceImport[]
  /**
   * Swift expression: imported C++ value -> public Swift value.
   * Evaluates a `cppValue` that is not a plain identifier once, and never
   * inside a closure it creates.
   */
  toSwift(cppValue: string): string
  /** Swift expression: public Swift value -> C++ value. Same rule. */
  fromSwift(swiftValue: string): string
  /**
   * The type `@_expose(Cxx)` members take or return directly instead of this
   * one, because `-Swift.h` cannot print some C++ types (top-level
   * `std::variant`, https://github.com/swiftlang/swift/issues/75865) or pass
   * them correctly (trivially copyable records, see `SwiftIndirectType`).
   * C++ converts implicitly. Usually `this`.
   */
  readonly exposedType: SwiftType
  /**
   * Whether the C++ type is trivially copyable. `-Swift.h` passes trivially
   * copyable structs and optionals with a mismatched layout (see
   * `SwiftIndirectType`), and containers copy such items instead of moving them.
   */
  readonly isCppTriviallyCopyable: boolean
  /**
   * Whether Swift uses the C++ type as it is and C++ can copy it with
   * `std::copy`, so arrays copy all items in one C++ call instead of
   * converting them one by one.
   */
  readonly isBulkCopyable?: boolean
  /**
   * Swift expression that converts one item of a `std::vector` of this type,
   * if that differs from `toSwift`. For example, Swift iterates
   * `std::vector<bool>` as bit references instead of `Bool`s.
   */
  vectorItemToSwift?(cppItem: string): string
}
