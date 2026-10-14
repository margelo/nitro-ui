import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceImport } from '../../SourceFile.js'
import { OptionalType } from '../../types/OptionalType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { wrapKotlinType } from '../wrapKotlinType.js'
import type { KotlinType } from './KotlinType.js'

/** JNI represents an optional as a nullable reference to its boxed value. */
export class KotlinOptionalType extends OptionalType implements KotlinType {
  override readonly wrappingType: KotlinType

  constructor(readonly type: OptionalType) {
    const wrappingType = wrapKotlinType(type.wrappingType)
    super(wrappingType)
    this.wrappingType = wrappingType
  }

  get boxed(): KotlinType {
    return this
  }
  get needsKotlinConversion(): boolean {
    return this.wrappingType.needsKotlinConversion
  }
  /** Callbacks cross JNI as named interfaces, which need no braces. */
  override get needsBraces(): boolean {
    return false
  }

  fromKotlin(value: string): string {
    if (this.needsKotlinConversion) {
      return `${value}?.let { ${this.wrappingType.fromKotlin('it')} }`
    }
    return value
  }
  toKotlin(value: string): string {
    if (this.needsKotlinConversion) {
      return `${value}?.let { ${this.wrappingType.toKotlin('it')} }`
    }
    return value
  }
  fromCpp(value: string): string {
    const jniValue = this.wrappingType.boxed.fromCpp(`${value}.value()`)
    return `${value}.has_value() ? ${jniValue} : nullptr`
  }
  toCpp(value: string): string {
    const cppValue = this.wrappingType.boxed.toCpp(value)
    return `${value} != nullptr ? std::make_optional(${cppValue}) : std::nullopt`
  }
  dereferenceToJObject(value: string): string {
    return this.wrappingType.boxed.dereferenceToJObject(value)
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return this.wrappingType.boxed.getCode(language, options)
      default:
        return super.getCode(language, options)
    }
  }

  override getRequiredImports(language: Language): SourceImport[] {
    return [
      ...this.type.getRequiredImports(language),
      ...this.wrappingType.getRequiredImports(language),
    ]
  }
}
