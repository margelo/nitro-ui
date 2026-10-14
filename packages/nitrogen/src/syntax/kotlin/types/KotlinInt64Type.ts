import { Int64Type } from '../../types/Int64Type.js'
import { KotlinBoxedType } from './KotlinBoxedType.js'
import type { KotlinType } from './KotlinType.js'

export class KotlinInt64Type extends Int64Type implements KotlinType {
  readonly jniPrimitiveArrayType = 'jni::JArrayLong'
  readonly needsKotlinConversion = false

  get boxed(): KotlinType {
    return new KotlinBoxedType(this, 'jni::JLong')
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
