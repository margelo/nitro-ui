import type { Language } from '../../../getPlatformSpecs.js'
import { NumberType } from '../../types/NumberType.js'
import {
  convertJniPrimitive,
  getJniPrimitiveCode,
  type GetKotlinCodeOptions,
  type KotlinConversion,
  type KotlinType,
} from './KotlinType.js'

export class KotlinNumberType extends NumberType implements KotlinType {
  readonly jniValueKind = 'primitive'
  readonly needsKotlinConversion = false

  override getCode(language: Language, options: GetKotlinCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniPrimitiveCode(
          super.getCode(language, options),
          'jni::JDouble',
          options
        )
      default:
        return super.getCode(language, options)
    }
  }

  convert(value: string, conversion: KotlinConversion): string {
    return convertJniPrimitive(value, conversion, 'jni::JDouble')
  }
}
