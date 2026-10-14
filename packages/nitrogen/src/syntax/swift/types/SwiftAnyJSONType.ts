import type { GetCodeOptions } from '../../types/Type.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceImport } from '../../SourceFile.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { AnyJSONType } from '../../types/AnyJSONType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftAnyJSONType extends AnyJSONType implements SwiftType {
  // The generated Package.swift exposes NitroModulesAppleSwift's header to the
  // module's generated header with -clang-header-expose-module.
  get canExportToCpp(): boolean {
    return true
  }
  get isReferenceType(): boolean {
    return false
  }

  get canImportFromCpp(): boolean {
    return false
  }

  readonly needsSwiftConversion = false
  readonly requiresExplicitSwiftTarget = false
  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++': {
        const type = 'NitroModulesAppleSwift::AnyJSON'
        return options.context === 'parameter' ? `const ${type}&` : type
      }
      default:
        return super.getCode(language, options)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return []
  }

  override getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    const imports: SourceImport[] = []
    switch (language) {
      case 'c++':
        imports.push({
          language,
          declaration: {
            forwardDeclaration:
              'namespace NitroModulesAppleSwift { class AnyJSON; }',
          },
          implementation: {
            name: 'NitroModulesSwiftBridge/NitroModulesAppleSwift-Swift-Cxx-Umbrella.hpp',
            space: 'system',
          },
        })
        if (context === 'implementation') {
          imports.push({
            language,
            declaration: {
              name: 'NitroModulesSwiftBridge/JSIConverter+SwiftAnyJSON.hpp',
              space: 'system',
            },
          })
        }
        break
      case 'swift':
      case 'kotlin':
        imports.push(...super.getRequiredImports(language))
        break
    }
    return imports
  }
}
