import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { SwiftType } from './SwiftType.js'
import type { GetCodeOptions } from '../../types/Type.js'

export class SwiftUnsafeVoidPointerType implements SwiftType {
  constructor(private readonly mutable: boolean = true) {}

  readonly kind = 'unsafe-void-pointer'
  readonly isEquatable = true
  readonly canImportFromCpp = true
  readonly canExportToCpp = true
  readonly isReferenceType = false
  readonly needsSwiftConversion = false
  readonly requiresExplicitSwiftTarget = false

  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }

  getCode(language: Language, _options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return this.mutable ? 'void*' : 'const void*'
      case 'swift':
        return this.mutable ? 'UnsafeMutableRawPointer' : 'UnsafeRawPointer'
      default:
        throw new Error(
          `Swift void pointers cannot be represented in ${language}`
        )
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return []
  }
  getRequiredImports(): SourceImport[] {
    return []
  }
  getExtraFiles(): SourceFile[] {
    return []
  }
}
