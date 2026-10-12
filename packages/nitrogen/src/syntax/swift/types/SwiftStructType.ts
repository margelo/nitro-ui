import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile } from '../../SourceFile.js'
import { StructType } from '../../types/StructType.js'
import { createSwiftStructBridge } from '../SwiftStruct.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { getForwardDeclaration } from '../../c++/getForwardDeclaration.js'
import type { SourceImport } from '../../SourceFile.js'
import type { SwiftType } from './SwiftType.js'
import { SwiftNamedType } from './SwiftNamedType.js'

export class SwiftStructType extends StructType implements SwiftType {
  override readonly properties: SwiftNamedType[]

  constructor(readonly type: StructType) {
    const properties = type.properties.map(
      (p) => new SwiftNamedType(p.name, wrapSwiftType(p))
    )
    super(type.structName, properties)
    this.properties = properties
  }

  get name(): string {
    return this.type.structName
  }
  override getExtraFiles(): SourceFile[] {
    return [
      ...this.properties.flatMap((p) => p.getExtraFiles()),
      ...createSwiftStructBridge(this),
    ]
  }

  get canExportToCpp(): boolean {
    return this.properties.every((p) => p.canExportToCpp)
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
    return this.properties.flatMap((p) => p.requiredCppHelpers)
  }

  override getRequiredImports(
    language: Language,
    context: 'header' | 'implementation' = 'implementation'
  ): SourceImport[] {
    if (language !== 'c++') return super.getRequiredImports(language)
    const imports: SourceImport[] = [
      ...this.properties.flatMap((p) => p.getRequiredImports('c++', context)),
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
