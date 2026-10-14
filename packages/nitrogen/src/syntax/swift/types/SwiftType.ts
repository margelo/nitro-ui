import type { SourceImport } from '../../SourceFile.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { Type } from '../../types/Type.js'

/** A concrete Swift representation used by C++ JSI converters. */
export interface SwiftType extends Type {
  readonly requiredCppHelpers: CppHelper[]
  /** Header imports may forward-declare types; implementations need their definitions. */
  getRequiredImports(
    language: Language,
    context?: 'declaration' | 'implementation'
  ): SourceImport[]
  /** Whether Swift can import this C++ representation directly. */
  readonly canImportFromCpp: boolean
  /** Whether this representation can appear in a Swift-exported C++ signature. */
  readonly canExportToCpp: boolean
  /** Whether this Swift value uses the retained class-reference bridge. */
  readonly isReferenceType: boolean
  /**
   * Whether this representation's C++ type names `swift::Optional` or `swift::Array`, including in nested signatures.
   * Bridge headers only forward-declare them, so C++ that converts such values must be compiled after the generated -Swift.h.
   */
  readonly containsSwiftGenerics: boolean
  /** Whether the public Swift API needs conversion to this representation. */
  readonly needsSwiftConversion: boolean
  /**
   * Whether the native C++ type can map to multiple Swift representations,
   * requiring an explicit Swift target in its SwiftConverter specialization.
   */
  readonly requiresExplicitSwiftTarget: boolean
  fromSwift(value: string): string
  toSwift(value: string): string
}
