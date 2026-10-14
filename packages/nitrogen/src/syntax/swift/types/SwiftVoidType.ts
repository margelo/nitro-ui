import type { CppHelper } from '../../c++/CppHelper.js'
import { VoidType } from '../../types/VoidType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftVoidType extends VoidType implements SwiftType {
  readonly canImportFromCpp = true
  readonly canExportToCpp = true
  readonly isReferenceType = false
  readonly containsSwiftGenerics = false
  readonly needsSwiftConversion = false
  readonly requiresExplicitSwiftTarget = false

  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }

  get requiredCppHelpers(): CppHelper[] {
    return []
  }
}
