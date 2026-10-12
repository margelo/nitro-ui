import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile } from '../../SourceFile.js'
import { VariantType } from '../../types/VariantType.js'
import { createSwiftVariant } from '../SwiftVariant.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { getForwardDeclaration } from '../../c++/getForwardDeclaration.js'
import type { SourceImport } from '../../SourceFile.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftVariantType extends VariantType implements SwiftType {
  override readonly variants: SwiftType[]

  constructor(readonly type: VariantType) {
    const variants = type.variants.map(wrapSwiftType)
    super(variants, type.aliasName)
    this.variants = variants
  }

  get name(): string {
    return this.type.getAliasName('swift')
  }
  override getExtraFiles(): SourceFile[] {
    return [
      ...this.variants.flatMap((v) => v.getExtraFiles()),
      ...createSwiftVariant(this),
    ]
  }

  get canExportToCpp(): boolean {
    return this.variants.every((v) => v.canExportToCpp)
  }
  get isReferenceType(): boolean {
    return false
  }

  readonly canImportFromCpp = false
  readonly needsSwiftConversion = true
  fromSwift(value: string): string {
    return `${this.name}_cxx(${value})`
  }
  toSwift(value: string): string {
    return `${value}.value`
  }

  get moduleName(): string {
    return NitroConfig.current.getIosModuleName()
  }
  get forwardDeclaration(): string {
    return getForwardDeclaration('class', `${this.name}_cxx`, this.moduleName)
  }

  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return `${this.moduleName}::${this.name}_cxx`
      case 'swift':
        return `${this.name}_cxx`
      default:
        return super.getCode(language)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return this.variants.flatMap((v) => v.requiredCppHelpers)
  }

  override getRequiredImports(
    language: Language,
    context: 'header' | 'implementation' = 'implementation'
  ): SourceImport[] {
    if (language !== 'c++') return super.getRequiredImports(language)
    const imports: SourceImport[] = [
      ...this.variants.flatMap((v) => v.getRequiredImports('c++', context)),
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
