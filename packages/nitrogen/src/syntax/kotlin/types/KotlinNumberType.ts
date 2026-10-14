import { NumberType } from '../../types/NumberType.js'
import { KotlinBoxedType } from './KotlinBoxedType.js'
import type { KotlinType } from './KotlinType.js'

export class KotlinNumberType extends NumberType implements KotlinType {
  readonly jniPrimitiveArrayType = 'jni::JArrayDouble'
  readonly needsKotlinConversion = false

  get boxed(): KotlinType {
    return new KotlinBoxedType(this, 'jni::JDouble')
  }

  fromKotlin(value: string): string {
    return value
  }
  toKotlin(value: string): string {
    return value
  }
  fromCpp(value: string): string {
    return value
  }
  toCpp(value: string): string {
    return value
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }
}
