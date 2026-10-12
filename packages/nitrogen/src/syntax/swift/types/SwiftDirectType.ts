import type { CppHelper } from '../../c++/CppHelper.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { GetCodeOptions, Type } from '../../types/Type.js'
import type { SwiftType } from './SwiftType.js'

/**
 * Imports a C++ type whose Swift representation is identical.
 * For example, `Double` in Swift is `double` in C++ - no conversion needed.
 */
export class SwiftDirectType implements SwiftType {
  constructor(readonly type: Type) {}

  get kind() {
    return this.type.kind
  }
  get canBePassedByReference() {
    return this.type.canBePassedByReference
  }
  get isEquatable() {
    return this.type.isEquatable
  }
  get canExportToCpp(): boolean {
    return true
  }
  get isReferenceType(): boolean {
    return false
  }

  get canImportFromCpp(): boolean {
    return true
  }
  readonly requiresExplicitSwiftTarget = false

  get needsSwiftConversion(): boolean {
    return false
  }
  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }

  getCode(language: Language, options?: GetCodeOptions): string {
    return this.type.getCode(language, options)
  }
  getExtraFiles(): SourceFile[] {
    return this.type.getExtraFiles()
  }
  get requiredCppHelpers(): CppHelper[] {
    return []
  }

  getRequiredImports(language: Language): SourceImport[] {
    return this.type.getRequiredImports(language)
  }
}
