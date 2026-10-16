import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceImport } from '../../SourceFile.js'
import { NamedWrappingType } from '../../types/NamedWrappingType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftNamedType
  extends NamedWrappingType<SwiftType>
  implements SwiftType
{
  fromSwift(swiftValue: string): string {
    return this.type.fromSwift(swiftValue)
  }
  toSwift(cppValue: string): string {
    return this.type.toSwift(cppValue)
  }
  get exposedType(): SwiftType {
    return this.type.exposedType
  }
  get isCppTriviallyCopyable(): boolean {
    return this.type.isCppTriviallyCopyable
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
