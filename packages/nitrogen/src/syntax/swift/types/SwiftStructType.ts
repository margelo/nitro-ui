import type { GetCodeOptions } from '../../types/Type.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile } from '../../SourceFile.js'
import { StructType } from '../../types/StructType.js'
import { createSwiftStructBridge } from '../SwiftStruct.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceImport } from '../../SourceFile.js'
import { getSwiftBridgeImports } from '../getSwiftImports.js'
import { boxIfNeeded } from './SwiftIndirectType.js'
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

  toSwift(cppValue: string): string {
    return `${this.name}(${cppValue})`
  }
  fromSwift(swiftValue: string): string {
    return `${swiftValue}.toCpp()`
  }
  get exposedType(): SwiftType {
    return boxIfNeeded(this)
  }
  get isCppTriviallyCopyable(): boolean {
    return this.properties.every((p) => p.isCppTriviallyCopyable)
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'swift':
        return NitroConfig.current.getCxxNamespace('swift', this.name)
      default:
        return super.getCode(language, options)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return this.properties.flatMap((p) => p.requiredCppHelpers)
  }

  override getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    const imports: SourceImport[] = []
    switch (language) {
      case 'c++':
        imports.push(
          ...this.properties.flatMap((p) =>
            p.getRequiredImports(language, context)
          ),
          ...super.getRequiredImports(language)
        )
        break
      case 'swift':
        imports.push(...getSwiftBridgeImports())
        break
    }
    return imports
  }
}
