import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import { escapeCppName } from '../../helpers.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { SwiftType } from './SwiftType.js'

/** A result introduced when lowering a Swift method or accessor. */
export class SwiftResultType implements SwiftType {
  constructor(readonly payload: SwiftType) {}

  readonly kind = 'swift-result'
  readonly canBePassedByReference = true
  readonly isEquatable = false
  readonly canImportFromCpp = true
  readonly canExportToCpp = true
  readonly isReferenceType = false
  readonly needsSwiftConversion = false
  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }

  get specializationName(): string {
    return `Result_${escapeCppName(this.payload.getCode('c++'))}`
  }

  getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return `Result<${this.payload.getCode('c++')}>`
      case 'swift':
        return `${NitroConfig.current.getSwiftBridgeNamespace('swift')}.${this.specializationName}`
      default:
        throw new Error(`Swift results cannot be represented in ${language}`)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return [
      ...this.payload.requiredCppHelpers,
      {
        header: {
          code: `using ${this.specializationName} = ${this.getCode('c++')};`,
          requiredImports: this.getRequiredImports('c++', 'declaration'),
        },
      },
    ]
  }

  getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    if (language === 'swift') {
      return [
        {
          language: 'swift',
          name: `${NitroConfig.current.getIosModuleName()}AppleCxx`,
          access: 'public',
        },
      ]
    }
    if (language !== 'c++') return []
    return [
      {
        language: 'c++',
        declaration: {
          name: 'NitroModulesAppleCxx/Result.hpp',
          space: 'system',
        },
      },
      ...this.payload.getRequiredImports('c++', context),
    ]
  }
  getExtraFiles(): SourceFile[] {
    return []
  }
}
