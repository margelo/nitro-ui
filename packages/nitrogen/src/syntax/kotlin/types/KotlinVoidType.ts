import { VoidType } from '../../types/VoidType.js'
import type { KotlinType } from './KotlinType.js'

export class KotlinVoidType extends VoidType implements KotlinType {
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
    return value
  }
  toCpp(value: string): string {
    return value
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }
}
