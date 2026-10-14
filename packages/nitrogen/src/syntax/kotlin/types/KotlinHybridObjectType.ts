import type { Language } from '../../../getPlatformSpecs.js'
import { getHybridObjectName } from '../../getHybridObjectName.js'
import type { SourceImport } from '../../SourceFile.js'
import { HybridObjectType } from '../../types/HybridObjectType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { getJniReferenceCode, type KotlinType } from './KotlinType.js'

export class KotlinHybridObjectType
  extends HybridObjectType
  implements KotlinType
{
  readonly needsKotlinConversion = false

  constructor(type: HybridObjectType) {
    super(
      type.hybridObjectName,
      type.implementationLanguage,
      type.baseTypes,
      type.sourceConfig
    )
  }

  get boxed(): KotlinType {
    return this
  }
  /** The C++ class holding the Kotlin instance, e.g. `JHybridImageSpec`. */
  get jniName(): string {
    const name = getHybridObjectName(this.hybridObjectName)
    if (this.sourceConfig.isExternalConfig) {
      // fully qualified name like "margelo::nitro::image::JHybridImageSpec"
      return this.sourceConfig.getCxxNamespace('c++', name.JHybridTSpec)
    }
    return name.JHybridTSpec
  }
  get fromCppReturnType(): string {
    // fromCpp() returns the global reference the C++ part already holds.
    const jniType = this.getCode('c++', { context: 'type-argument' })
    return `jni::global_ref<${jniType}>`
  }

  fromKotlin(value: string): string {
    return value
  }
  toKotlin(value: string): string {
    return value
  }
  fromCpp(value: string): string {
    return `std::dynamic_pointer_cast<${this.jniName}>(${value})->getJavaPart()`
  }
  toCpp(value: string): string {
    const name = getHybridObjectName(this.hybridObjectName)
    return `${value}->get${name.JHybridTSpec}()`
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniReferenceCode(`${this.jniName}::JavaPart`, options.context)
      default:
        return super.getCode(language, options)
    }
  }

  override getRequiredImports(language: Language): SourceImport[] {
    const imports = super.getRequiredImports(language)
    switch (language) {
      case 'c++': {
        const name = getHybridObjectName(this.hybridObjectName)
        if (this.sourceConfig.isExternalConfig) {
          imports.push({
            language: language,
            declaration: {
              name: `${this.sourceConfig.getAndroidCxxLibName()}/${name.JHybridTSpec}.hpp`,
              space: 'system',
            },
          })
        } else {
          imports.push({
            language: language,
            declaration: { name: `${name.JHybridTSpec}.hpp`, space: 'user' },
          })
        }
        break
      }
    }
    return imports
  }
}
