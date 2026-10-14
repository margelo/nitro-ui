import type { Language } from '../../../getPlatformSpecs.js'
import { BooleanType } from '../../types/BooleanType.js'
import {
  convertJniPrimitive,
  getJniPrimitiveCode,
  type GetKotlinCodeOptions,
  type KotlinConversion,
  type KotlinType,
} from './KotlinType.js'

export class KotlinBooleanType extends BooleanType implements KotlinType {
  readonly jniValueKind = 'primitive'
  readonly needsKotlinConversion = false

  override getCode(language: Language, options: GetKotlinCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniPrimitiveCode('jboolean', 'jni::JBoolean', options)
      default:
        return super.getCode(language, options)
    }
  }

  convert(value: string, conversion: KotlinConversion): string {
    const jniValue = convertJniPrimitive(value, conversion, 'jni::JBoolean')
    if (conversion.in === 'c++' && conversion.from === 'kotlin') {
      // jboolean is not bool; Java stores it as an unsigned char.
      return `static_cast<bool>(${jniValue})`
    }
    return jniValue
  }
}
