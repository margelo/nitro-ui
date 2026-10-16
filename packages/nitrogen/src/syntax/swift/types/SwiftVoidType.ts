import type { CppHelper } from '../../c++/CppHelper.js'
import { VoidType } from '../../types/VoidType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftVoidType extends VoidType implements SwiftType {
  fromSwift(swiftValue: string): string {
    return swiftValue
  }
  toSwift(cppValue: string): string {
    return cppValue
  }
  get exposedType(): SwiftType {
    return this
  }
  readonly isCppTriviallyCopyable = false

  get requiredCppHelpers(): CppHelper[] {
    return []
  }
}
