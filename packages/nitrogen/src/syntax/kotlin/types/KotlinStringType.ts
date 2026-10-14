import type { Language } from '../../../getPlatformSpecs.js'
import { StringType } from '../../types/StringType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { getJniReferenceCode, type KotlinType } from './KotlinType.js'

export class KotlinStringType extends StringType implements KotlinType {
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
    return `jni::make_jstring(${value})`
  }
  toCpp(value: string): string {
    return `${value}->toStdString()`
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniReferenceCode('jni::JString', options.context)
      default:
        return super.getCode(language, options)
    }
  }
}
