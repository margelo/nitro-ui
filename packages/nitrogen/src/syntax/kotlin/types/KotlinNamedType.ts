import { NamedWrappingType } from '../../types/NamedWrappingType.js'
import type { KotlinType } from './KotlinType.js'

export class KotlinNamedType
  extends NamedWrappingType<KotlinType>
  implements KotlinType
{
  get boxed(): KotlinType {
    return this.type.boxed
  }
  get jniPrimitiveArrayType(): string | undefined {
    return this.type.jniPrimitiveArrayType
  }
  get needsKotlinConversion(): boolean {
    return this.type.needsKotlinConversion
  }
  get fromCppReturnType(): string | undefined {
    return this.type.fromCppReturnType
  }

  fromKotlin(value: string): string {
    return this.type.fromKotlin(value)
  }
  toKotlin(value: string): string {
    return this.type.toKotlin(value)
  }
  fromCpp(value: string): string {
    return this.type.fromCpp(value)
  }
  toCpp(value: string): string {
    return this.type.toCpp(value)
  }
  dereferenceToJObject(value: string): string {
    return this.type.dereferenceToJObject(value)
  }
}
