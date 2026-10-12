import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile } from '../../SourceFile.js'
import { EnumType } from '../../types/EnumType.js'
import { createSwiftEnumBridge } from '../SwiftEnum.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { getForwardDeclaration } from '../../c++/getForwardDeclaration.js'
import type { SourceImport } from '../../SourceFile.js'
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

  get canExportToCpp(): boolean {
    return true
  }
  get isReferenceType(): boolean {
    return false
  }

  readonly canImportFromCpp = false
  readonly needsSwiftConversion = false
  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }

  get moduleName(): string {
    return NitroConfig.current.getIosModuleName()
  }
  get forwardDeclaration(): string {
    return getForwardDeclaration('class', this.name, this.moduleName)
  }

  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return `${this.moduleName}::${this.name}`
      case 'swift':
        return this.name
      default:
        return super.getCode(language)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return []
  }

  override getRequiredImports(
    language: Language,
    context: 'header' | 'implementation' = 'implementation'
  ): SourceImport[] {
    if (language !== 'c++') return super.getRequiredImports(language)
    const imports: SourceImport[] = [
      {
        language: 'c++',
        name: `${this.moduleName}-Swift.h`,
        space: 'user',
        forwardDeclaration: this.forwardDeclaration,
      },
    ]
    if (context === 'implementation') {
      imports.push(
        {
          language: 'c++',
          name: `JSIConverter+${this.name}.hpp`,
          space: 'user',
        },
        {
          language: 'c++',
          name: `SwiftConverter+${this.name}.hpp`,
          space: 'user',
        }
      )
    }
    return imports
  }
}
