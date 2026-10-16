import type { GetCodeOptions } from '../../types/Type.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import { PromiseType } from '../../types/PromiseType.js'
import { createSwiftPromiseBridge } from '../SwiftPromise.js'
import { getSwiftBridgeImports } from '../getSwiftImports.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftPromiseType extends PromiseType implements SwiftType {
  override readonly resultingType: SwiftType

  constructor(readonly type: PromiseType) {
    const resultingType = wrapSwiftType(type.resultingType)
    super(resultingType)
    this.resultingType = resultingType
  }

  toSwift(cppValue: string): string {
    // The C++ Promise conforms to the Swift Promise protocol.
    return cppValue
  }
  fromSwift(swiftValue: string): string {
    return `${swiftValue}.toCpp()`
  }
  get exposedType(): SwiftType {
    return this
  }
  readonly isCppTriviallyCopyable = false

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'swift':
        return `bridge.${this.specializationName}`
      default:
        return super.getCode(language, options)
    }
  }

  override getExtraFiles(): SourceFile[] {
    return [
      ...this.resultingType.getExtraFiles(),
      ...createSwiftPromiseBridge(this),
    ]
  }

  get requiredCppHelpers(): CppHelper[] {
    const promiseAliasCode = `
using ${this.specializationName} = ${this.getCode('c++', { context: 'value' })};
`.trim()
    return [
      ...this.resultingType.requiredCppHelpers,
      {
        header: {
          code: promiseAliasCode,
          requiredImports: this.getRequiredImports('c++', 'declaration'),
        },
      },
    ]
  }

  override getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    const imports: SourceImport[] = []
    switch (language) {
      case 'c++':
        imports.push(
          ...this.resultingType.getRequiredImports(language, context),
          {
            language: language,
            declaration: {
              name: 'NitroModulesCxx/Promise.hpp',
              space: 'system',
            },
          }
        )
        break
      case 'swift':
        imports.push(...getSwiftBridgeImports())
        break
    }
    return imports
  }
}
