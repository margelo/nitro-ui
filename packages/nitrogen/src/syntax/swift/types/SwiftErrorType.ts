import type { GetCodeOptions } from '../../types/Type.js'
import type { SourceImport } from '../../SourceFile.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { ErrorType } from '../../types/ErrorType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftErrorType extends ErrorType implements SwiftType {
  fromSwift(swiftValue: string): string {
    return `${swiftValue}.toCpp()`
  }
  toSwift(cppValue: string): string {
    return `RuntimeError.from(cppError: ${cppValue})`
  }
  get exposedType(): SwiftType {
    return this
  }
  readonly isCppTriviallyCopyable = false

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
        imports.push({
          language: language,
          name: 'NitroModulesAppleSwift',
          access: 'public',
        })
        break
    }
    return imports
  }

  get requiredCppHelpers(): CppHelper[] {
    return []
  }
}
