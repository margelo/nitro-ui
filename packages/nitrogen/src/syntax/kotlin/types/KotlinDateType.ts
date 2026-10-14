import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceImport } from '../../SourceFile.js'
import { DateType } from '../../types/DateType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { getJniReferenceCode, type KotlinType } from './KotlinType.js'

export class KotlinDateType extends DateType implements KotlinType {
  readonly needsKotlinConversion = false

  get boxed(): KotlinType {
    return this
  }

  fromKotlin(value: string): string {
    return value
  }
  toKotlin(value: string): string {
    return value
  }
  fromCpp(value: string): string {
    return `JInstant::fromChrono(${value})`
  }
  toCpp(value: string): string {
    return `${value}->toChrono()`
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniReferenceCode('JInstant', options.context)
      default:
        return super.getCode(language, options)
    }
  }

  override getRequiredImports(language: Language): SourceImport[] {
    const imports = super.getRequiredImports(language)
    switch (language) {
      case 'c++':
        imports.push({
          language: language,
          declaration: { name: 'NitroModules/JInstant.hpp', space: 'system' },
        })
        break
    }
    return imports
  }
}
