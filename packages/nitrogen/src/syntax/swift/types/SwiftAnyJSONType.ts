import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceImport } from '../../SourceFile.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { AnyJSONType } from '../../types/AnyJSONType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftAnyJSONType extends AnyJSONType implements SwiftType {
  get canExportToCpp(): boolean {
    return false
  }
  get isReferenceType(): boolean {
    return false
  }

  get canImportFromCpp(): boolean {
    return false
  }

  readonly needsSwiftConversion = false
  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }

  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return 'NitroModulesAppleSwift::AnyJSON'
      default:
        return super.getCode(language)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return []
  }

  override getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    if (language !== 'c++') return super.getRequiredImports(language)
    const imports: SourceImport[] = [
      {
        language: 'c++',
        declaration: {
          forwardDeclaration:
            'namespace NitroModulesAppleSwift { class AnyJSON; }',
        },
        implementation: {
          name: 'NitroModulesAppleSwift-Swift.h',
          space: 'user',
        },
      },
    ]
    if (context === 'implementation') {
      imports.push({
        language: 'c++',
        declaration: {
          name: 'NitroModulesSwiftBridge/JSIConverter+SwiftAnyJSON.hpp',
          space: 'system',
        },
      })
    }
    return imports
  }
}
