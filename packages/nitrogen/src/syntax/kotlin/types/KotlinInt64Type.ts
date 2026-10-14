import type { Language } from '../../../getPlatformSpecs.js'
import { Int64Type } from '../../types/Int64Type.js'
import {
  convertJniPrimitive,
  getJniPrimitiveCode,
  type GetKotlinCodeOptions,
  type KotlinConversion,
  type KotlinType,
} from './KotlinType.js'

export class KotlinInt64Type extends Int64Type implements KotlinType {
  readonly jniValueKind = 'primitive'
  readonly needsKotlinConversion = false

  override getCode(language: Language, options: GetKotlinCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniPrimitiveCode(
          super.getCode(language, options),
          'jni::JLong',
          options
        )
      default:
        return super.getCode(language, options)
    }
  }

  convert(value: string, conversion: KotlinConversion): string {
    return convertJniPrimitive(value, conversion, 'jni::JLong')
  }
}
