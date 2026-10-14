import type { Language } from '../../../getPlatformSpecs.js'
import { UInt64Type } from '../../types/UInt64Type.js'
import {
  convertJniPrimitive,
  getJniPrimitiveCode,
  type GetKotlinCodeOptions,
  type KotlinConversion,
  type KotlinType,
} from './KotlinType.js'

/** JNI has no unsigned 64-bit integer, so `ULong` crosses it as a reinterpreted `Long`. */
export class KotlinUInt64Type extends UInt64Type implements KotlinType {
  readonly jniValueKind = 'primitive'
  readonly needsKotlinConversion = true

  override getCode(language: Language, options: GetKotlinCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniPrimitiveCode('jlong', 'jni::JLong', options)
      case 'kotlin':
        return 'Long'
      default:
        return super.getCode(language, options)
    }
  }

  convert(value: string, conversion: KotlinConversion): string {
    switch (conversion.in) {
      case 'kotlin':
        switch (conversion.from) {
          case 'kotlin':
            return `${value}.toLong()`
          case 'c++':
            return `${value}.toULong()`
        }
      case 'c++': {
        const jniValue = convertJniPrimitive(value, conversion, 'jni::JLong')
        switch (conversion.from) {
          case 'kotlin':
            // jlong is signed in Java.
            return `static_cast<uint64_t>(${jniValue})`
          case 'c++':
            return jniValue
        }
      }
    }
  }
}
