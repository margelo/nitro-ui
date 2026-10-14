import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceImport } from '../../SourceFile.js'
import { NamedWrappingType } from '../../types/NamedWrappingType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftNamedType
  extends NamedWrappingType<SwiftType>
  implements SwiftType
{
  get canExportToCpp(): boolean {
    return this.type.canExportToCpp
  }
  get isReferenceType(): boolean {
    return this.type.isReferenceType
  }
  get containsSwiftGenerics(): boolean {
    return this.type.containsSwiftGenerics
  }

  get canImportFromCpp(): boolean {
    return this.type.canImportFromCpp
  }
  get requiresExplicitSwiftTarget(): boolean {
    return this.type.requiresExplicitSwiftTarget
  }
  get needsSwiftConversion(): boolean {
    return this.type.needsSwiftConversion
  }
  fromSwift(value: string): string {
    return this.type.fromSwift(value)
  }
  toSwift(value: string): string {
    return this.type.toSwift(value)
  }
  get requiredCppHelpers(): CppHelper[] {
    return this.type.requiredCppHelpers
  }

  override getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    return this.type.getRequiredImports(language, context)
  }
}
