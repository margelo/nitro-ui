import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { getJniReferenceCode, type KotlinType } from './KotlinType.js'

/**
 * A JNI primitive boxed into an object, e.g. `double` as `jni::JDouble`.
 * JNI requires objects in optionals, maps, promise results, and callback results.
 */
export class KotlinBoxedType implements KotlinType {
  constructor(
    readonly type: KotlinType,
    readonly jniType: string
  ) {}

  get kind() {
    return this.type.kind
  }
  get isEquatable() {
    return this.type.isEquatable
  }
  get boxed(): KotlinType {
    return this
  }
  get needsKotlinConversion(): boolean {
    return this.type.needsKotlinConversion
  }

  fromKotlin(value: string): string {
    return this.type.fromKotlin(value)
  }
  toKotlin(value: string): string {
    return this.type.toKotlin(value)
  }
  fromCpp(value: string): string {
    return `${this.jniType}::valueOf(${value})`
  }
  toCpp(value: string): string {
    return this.type.toCpp(`${value}->value()`)
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }

  getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniReferenceCode(this.jniType, options.context)
      default:
        return this.type.getCode(language, options)
    }
  }
  getExtraFiles(): SourceFile[] {
    return this.type.getExtraFiles()
  }
  getRequiredImports(language: Language): SourceImport[] {
    return this.type.getRequiredImports(language)
  }
}
