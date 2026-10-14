import type { GetCodeOptions } from '../../types/Type.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import { escapeCppName } from '../../helpers.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { SwiftType } from './SwiftType.js'

/** A result introduced when lowering a Swift method, accessor or callback. */
export class SwiftResultType implements SwiftType {
  constructor(
    readonly payload: SwiftType,
    readonly sourceConfig = NitroConfig.current,
    private readonly swiftNamespace = sourceConfig.getSwiftBridgeNamespace(
      'swift'
    )
  ) {}

  readonly kind = 'swift-result'
  readonly isEquatable = false
  readonly canImportFromCpp = true
  readonly canExportToCpp = true
  readonly isReferenceType = false
  get containsSwiftGenerics(): boolean {
    return this.payload.containsSwiftGenerics
  }
  readonly needsSwiftConversion = false
  readonly requiresExplicitSwiftTarget = false
  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }

  get specializationName(): string {
    return `Result_${escapeCppName(this.payload.getCode('c++', { context: 'type-argument' }))}`
  }

  getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++': {
        const payload = this.payload.getCode(language, {
          ...options,
          context: 'type-argument',
        })
        const owner = this.sourceConfig.getSwiftBridgeNamespace('c++')
        const type = `Result<${payload}, ${owner}::ResultTag>`
        return options.context === 'parameter' ? `const ${type}&` : type
      }
      case 'swift':
        return `${this.swiftNamespace}.${this.specializationName}`
      default:
        throw new Error(`Swift results cannot be represented in ${language}`)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    const resultTagCode = `
// Distinct specializations prevent duplicate Swift metadata across module headers.
struct ResultTag {};
`.trim()
    const resultAliasCode = `
using ${this.specializationName} = ${this.getCode('c++', { context: 'value' })};
`.trim()
    return [
      ...this.payload.requiredCppHelpers,
      {
        header: {
          code: resultTagCode,
          requiredImports: [],
        },
      },
      {
        header: {
          code: resultAliasCode,
          requiredImports: this.getRequiredImports('c++', 'declaration'),
        },
      },
    ]
  }

  getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    const imports: SourceImport[] = []
    switch (language) {
      case 'c++':
        imports.push(
          {
            language: language,
            declaration: {
              name: 'NitroModulesAppleCxx/Result.hpp',
              space: 'system',
            },
          },
          ...this.payload.getRequiredImports(language, context)
        )
        break
      case 'swift':
        imports.push({
          language: language,
          name: `${this.sourceConfig.getIosModuleName()}AppleCxx`,
          access: 'public',
        })
        break
    }
    return imports
  }
  getExtraFiles(): SourceFile[] {
    return []
  }
}
