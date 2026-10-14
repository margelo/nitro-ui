import type { Language } from '../../../getPlatformSpecs.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { UInt64Type } from '../../types/UInt64Type.js'
import { KotlinBoxedType } from './KotlinBoxedType.js'
import type { KotlinType } from './KotlinType.js'

/** JNI has no unsigned 64-bit integer, so `ULong` crosses it as a reinterpreted `Long`. */
export class KotlinUInt64Type extends UInt64Type implements KotlinType {
  readonly jniPrimitiveArrayType = 'jni::JArrayLong'
  readonly needsKotlinConversion = true

  get boxed(): KotlinType {
    return new KotlinBoxedType(this, 'jni::JLong')
  }

  fromKotlin(value: string): string {
    return `${value}.toLong()`
  }
  toKotlin(value: string): string {
    return `${value}.toULong()`
  }
  fromCpp(value: string): string {
    return value
  }
  toCpp(value: string): string {
    // jlong is signed in Java.
    return `static_cast<uint64_t>(${value})`
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return 'jlong'
      case 'kotlin':
        return 'Long'
      default:
        return super.getCode(language, options)
    }
  }
}
