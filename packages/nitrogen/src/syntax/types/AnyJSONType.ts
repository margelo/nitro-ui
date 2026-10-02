import type { Language } from '../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'
import type { Type, TypeKind } from './Type.js'

export class AnyJSONType implements Type {
  get canBePassedByReference(): boolean {
    // It's a shared_ptr<..>, no ref.
    return true
  }

  get kind(): TypeKind {
    return 'any-json'
  }
  get isEquatable(): boolean {
    return true
  }

  getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return 'AnyJSON'
      case 'swift':
        return 'AnyJSON'
      default:
        throw new Error(
          `Language ${language} is not yet supported for AnyJSONType!`
        )
    }
  }
  getExtraFiles(): SourceFile[] {
    return []
  }
  getRequiredImports(language: Language): SourceImport[] {
    const imports: SourceImport[] = []
    switch (language) {
      case 'c++':
        imports.push({
          name: 'NitroModulesCxx/AnyJSON.hpp',
          language: 'c++',
          space: 'system',
        })
        break
      case 'swift':
        imports.push({
          name: 'NitroModulesAppleSwift',
          language: 'swift',
          space: 'system',
        })
        break
      case 'kotlin':
        imports.push({
          name: 'com.margelo.nitro.core.AnyJSON',
          language: 'kotlin',
          space: 'system',
        })
        break
    }
    return imports
  }
}
