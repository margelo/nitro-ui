import type { Language } from '../../../getPlatformSpecs.js'
import { ErrorType } from '../../types/ErrorType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { getJniReferenceCode, type KotlinType } from './KotlinType.js'

export class KotlinErrorType extends ErrorType implements KotlinType {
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
    return `jni::getJavaExceptionForCppException(${value})`
  }
  toCpp(value: string): string {
    return `std::make_exception_ptr(jni::JniException(${value}))`
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniReferenceCode('jni::JThrowable', options.context)
      default:
        return super.getCode(language, options)
    }
  }
}
