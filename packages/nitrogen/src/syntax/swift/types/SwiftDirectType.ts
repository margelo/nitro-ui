import type { CppHelper } from '../../c++/CppHelper.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { GetCodeOptions, Type } from '../../types/Type.js'
import type { SwiftType } from './SwiftType.js'

/**
 * Imports a C++ type whose Swift representation is identical.
 * For example, `Double` in Swift is `double` in C++ - no conversion needed.
 */
export class SwiftDirectType implements SwiftType {
  constructor(readonly type: Type) {}

  get kind() {
    return this.type.kind
  }
  get isEquatable() {
    return this.type.isEquatable
  }

  fromSwift(swiftValue: string): string {
    return swiftValue
  }
  toSwift(cppValue: string): string {
    return cppValue
  }
  get exposedType(): SwiftType {
    return this
  }
  get isCppTriviallyCopyable(): boolean {
    switch (this.kind) {
      case 'array-buffer':
      case 'any-json':
        return false
      default:
        return true
    }
  }
  get isBulkCopyable(): boolean {
    switch (this.kind) {
      case 'number':
      case 'int64':
      case 'uint64':
        return true
      default:
        // Only plain numbers. std::vector<bool> packs its items into bits.
        return false
    }
  }

  vectorItemToSwift(cppItem: string): string {
    switch (this.kind) {
      case 'boolean':
        // std::vector<bool> packs its items, so Swift iterates bit references instead of `Bool`s.
        return `Bool(fromCxx: ${cppItem})`
      default:
        return this.toSwift(cppItem)
    }
  }

  getCode(language: Language, options: GetCodeOptions): string {
    return this.type.getCode(language, options)
  }
  getExtraFiles(): SourceFile[] {
    return this.type.getExtraFiles()
  }
  get requiredCppHelpers(): CppHelper[] {
    return []
  }

  getRequiredImports(language: Language): SourceImport[] {
    return this.type.getRequiredImports(language)
  }
}
