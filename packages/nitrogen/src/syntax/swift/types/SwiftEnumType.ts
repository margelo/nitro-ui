import type { GetCodeOptions } from '../../types/Type.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile } from '../../SourceFile.js'
import { EnumType } from '../../types/EnumType.js'
import { createSwiftEnumBridge } from '../SwiftEnum.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceImport } from '../../SourceFile.js'
import { getSwiftBridgeImports } from '../getSwiftImports.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftEnumType extends EnumType implements SwiftType {
  constructor(readonly type: EnumType) {
    super(type)
  }

  get name(): string {
    return this.type.enumName
  }
  override getExtraFiles(): SourceFile[] {
    return createSwiftEnumBridge(this)
  }

  toSwift(cppValue: string): string {
    return `${this.name}(${cppValue})`
  }
  fromSwift(swiftValue: string): string {
    return `${swiftValue}.toCpp()`
  }
  get exposedType(): SwiftType {
    return this
  }
  readonly isCppTriviallyCopyable = true

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'swift':
        return NitroConfig.current.getCxxNamespace('swift', this.name)
      default:
        return super.getCode(language, options)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return []
  }

  override getRequiredImports(language: Language): SourceImport[] {
    const imports: SourceImport[] = []
    switch (language) {
      case 'c++':
        imports.push(...super.getRequiredImports(language))
        break
      case 'swift':
        imports.push(...getSwiftBridgeImports())
        break
    }
    return imports
  }
}
