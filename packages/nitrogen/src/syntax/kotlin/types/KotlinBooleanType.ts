import type { Language } from '../../../getPlatformSpecs.js'
import { BooleanType } from '../../types/BooleanType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { KotlinBoxedType } from './KotlinBoxedType.js'
import type { KotlinType } from './KotlinType.js'

export class KotlinBooleanType extends BooleanType implements KotlinType {
  readonly jniPrimitiveArrayType = 'jni::JArrayBoolean'
  readonly needsKotlinConversion = false

  get boxed(): KotlinType {
    return new KotlinBoxedType(this, 'jni::JBoolean')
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
    // jboolean is not bool; Java stores it as an unsigned char.
    return `static_cast<bool>(${value})`
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return 'jboolean'
      default:
        return super.getCode(language, options)
    }
  }
}
