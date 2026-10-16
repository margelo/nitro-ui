import type { GetCodeOptions } from '../../types/Type.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { StringType } from '../../types/StringType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftStringType extends StringType implements SwiftType {
  fromSwift(swiftValue: string): string {
    return `std.string(${swiftValue})`
  }
  toSwift(cppValue: string): string {
    return `String(${cppValue})`
  }
  get exposedType(): SwiftType {
    return this
  }
  readonly isCppTriviallyCopyable = false

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'swift':
        return 'std.string'
      default:
        return super.getCode(language, options)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return []
  }
}
