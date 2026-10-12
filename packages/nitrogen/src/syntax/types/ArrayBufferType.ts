import type { Language } from '../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'
import type { Type, TypeKind } from './Type.js'

export class ArrayBufferType implements Type {
  get canBePassedByReference(): boolean {
    // It's a shared_ptr.
    return true
  }

  get kind(): TypeKind {
    return 'array-buffer'
  }
  get isEquatable(): boolean {
    return true
  }

  getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return 'ArrayBuffer'
      case 'swift':
        return 'ArrayBuffer'
      case 'kotlin':
        return 'ArrayBuffer'
      default:
        throw new Error(
          `Language ${language} is not yet supported for ArrayBufferType!`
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
          language: 'c++',
          declaration: {
            name: 'NitroModulesCxx/ArrayBuffer.hpp',
            space: 'system',
          },
        })
        break
      case 'swift':
        imports.push({
          name: 'NitroModulesAppleSwift',
          language: 'swift',
          access: 'public',
        })
        break
      case 'kotlin':
        imports.push({
          name: 'com.margelo.nitro.core.ArrayBuffer',
          language: 'kotlin',
        })
        break
    }
    return imports
  }
}
