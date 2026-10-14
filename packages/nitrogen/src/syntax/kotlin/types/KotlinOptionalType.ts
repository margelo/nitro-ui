import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceImport } from '../../SourceFile.js'
import { OptionalType } from '../../types/OptionalType.js'
import { wrapKotlinType } from '../wrapKotlinType.js'
import type {
  GetKotlinCodeOptions,
  JniValueKind,
  KotlinConversion,
  KotlinType,
} from './KotlinType.js'

/** JNI represents an optional as a nullable reference to its boxed value. */
export class KotlinOptionalType extends OptionalType implements KotlinType {
  override readonly wrappingType: KotlinType

  constructor(readonly type: OptionalType) {
    const wrappingType = wrapKotlinType(type.wrappingType)
    super(wrappingType)
    this.wrappingType = wrappingType
  }

  get jniValueKind(): JniValueKind {
    switch (this.wrappingType.jniValueKind) {
      case 'primitive':
        // Boxed primitives are wrappers such as `jni::JDouble`.
        return 'wrapper'
      case 'wrapper':
      case 'pointer':
        return this.wrappingType.jniValueKind
    }
  }
  get needsKotlinConversion(): boolean {
    return this.wrappingType.needsKotlinConversion
  }
  /** Callbacks cross JNI as named interfaces, which need no braces. */
  override get needsBraces(): boolean {
    return false
  }

  convert(value: string, conversion: KotlinConversion): string {
    switch (conversion.in) {
      case 'kotlin': {
        if (!this.needsKotlinConversion) return value
        const wrappedValue = this.wrappingType.convert('it', conversion)
        return `${value}?.let { ${wrappedValue} }`
      }
      case 'c++': {
        const boxedConversion = { ...conversion, boxed: true }
        switch (boxedConversion.from) {
          case 'c++': {
            const jniValue = this.wrappingType.convert(
              `${value}.value()`,
              boxedConversion
            )
            return `${value}.has_value() ? ${jniValue} : nullptr`
          }
          case 'kotlin': {
            const cppValue = this.wrappingType.convert(value, boxedConversion)
            return `${value} != nullptr ? std::make_optional(${cppValue}) : std::nullopt`
          }
        }
      }
    }
  }

  override getCode(language: Language, options: GetKotlinCodeOptions): string {
    switch (language) {
      case 'c++':
        return this.wrappingType.getCode(language, { ...options, boxed: true })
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
