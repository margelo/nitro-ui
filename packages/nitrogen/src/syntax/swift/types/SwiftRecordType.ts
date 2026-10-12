import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile } from '../../SourceFile.js'
import { RecordType } from '../../types/RecordType.js'
import { createSwiftRecordBridge } from '../SwiftRecord.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { getForwardDeclaration } from '../../c++/getForwardDeclaration.js'
import type { SourceImport } from '../../SourceFile.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftRecordType extends RecordType implements SwiftType {
  override readonly keyType: SwiftType
  override readonly valueType: SwiftType

  constructor(readonly type: RecordType) {
    const keyType = wrapSwiftType(type.keyType)
    const valueType = wrapSwiftType(type.valueType)
    super(keyType, valueType)
    this.keyType = keyType
    this.valueType = valueType
  }

  get name(): string {
    return this.specializationName
  }
  get needsSwiftConversion(): boolean {
    return true
  }
  fromSwift(value: string): string {
    return `${this.name}(${value})`
  }
  toSwift(value: string): string {
    return `${value}.dictionary`
  }

  override getExtraFiles(): SourceFile[] {
    return [
      ...this.keyType.getExtraFiles(),
      ...this.valueType.getExtraFiles(),
      ...createSwiftRecordBridge(this),
    ]
  }

  get canExportToCpp(): boolean {
    return this.keyType.canExportToCpp && this.valueType.canExportToCpp
  }
  get isReferenceType(): boolean {
    return false
  }

  readonly canImportFromCpp = false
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
    return [
      ...this.keyType.requiredCppHelpers,
      ...this.valueType.requiredCppHelpers,
    ]
  }

  override getRequiredImports(
    language: Language,
    context: 'header' | 'implementation' = 'implementation'
  ): SourceImport[] {
    if (language !== 'c++') return super.getRequiredImports(language)
    const imports: SourceImport[] = [
      ...this.keyType.getRequiredImports('c++', context),
      ...this.valueType.getRequiredImports('c++', context),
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
