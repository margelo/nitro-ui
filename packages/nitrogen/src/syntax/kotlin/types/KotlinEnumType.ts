import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import { EnumType } from '../../types/EnumType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { createKotlinEnum } from '../KotlinEnum.js'
import { getJniReferenceCode, type KotlinType } from './KotlinType.js'

export class KotlinEnumType extends EnumType implements KotlinType {
  readonly needsKotlinConversion = false

  get boxed(): KotlinType {
    return this
  }
  get jniName(): string {
    return `J${this.enumName}`
  }

  fromKotlin(value: string): string {
    return value
  }
  toKotlin(value: string): string {
    return value
  }
  fromCpp(value: string): string {
    return `${this.jniName}::fromCpp(${value})`
  }
  toCpp(value: string): string {
    return `${value}->toCpp()`
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniReferenceCode(this.jniName, options.context)
      default:
        return super.getCode(language, options)
    }
  }

  override getExtraFiles(): SourceFile[] {
    return createKotlinEnum(this)
  }

  override getRequiredImports(language: Language): SourceImport[] {
    const imports = super.getRequiredImports(language)
    switch (language) {
      case 'c++':
        imports.push({
          language: language,
          declaration: { name: `${this.jniName}.hpp`, space: 'user' },
        })
        break
    }
    return imports
  }
}
