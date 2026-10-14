import type { GetCodeOptions } from '../../types/Type.js'
import type { SourceImport } from '../../SourceFile.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { ErrorType } from '../../types/ErrorType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftErrorType extends ErrorType implements SwiftType {
  get canExportToCpp(): boolean {
    return true
  }
  get isReferenceType(): boolean {
    return false
  }
  get containsSwiftGenerics(): boolean {
    return false
  }

  readonly canImportFromCpp = true

  readonly requiresExplicitSwiftTarget = false

  get needsSwiftConversion(): boolean {
    return true
  }
  fromSwift(value: string): string {
    return `${value}.toCpp()`
  }
  toSwift(value: string): string {
    return `RuntimeError.from(cppError: ${value})`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'swift':
        return 'std.exception_ptr'
      default:
        return super.getCode(language, options)
    }
  }

  override getRequiredImports(language: Language): SourceImport[] {
    const imports = super.getRequiredImports(language)
    switch (language) {
      case 'swift':
        imports.push({ language, name: 'CxxStdlib', access: 'public' })
        break
    }
    return imports
  }

  get requiredCppHelpers(): CppHelper[] {
    return []
  }

}
