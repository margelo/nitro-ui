import type { Language } from '../../../getPlatformSpecs.js'
import { indent } from '../../../utils.js'
import type { SourceImport } from '../../SourceFile.js'
import { RecordType } from '../../types/RecordType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { wrapKotlinType } from '../wrapKotlinType.js'
import { getJniReferenceCode, type KotlinType } from './KotlinType.js'

/** JNI represents a record as a `java.util.Map` of boxed keys and values. */
export class KotlinRecordType extends RecordType implements KotlinType {
  override readonly keyType: KotlinType
  override readonly valueType: KotlinType

  constructor(readonly type: RecordType) {
    const keyType = wrapKotlinType(type.keyType)
    const valueType = wrapKotlinType(type.valueType)
    super(keyType, valueType)
    this.keyType = keyType
    this.valueType = valueType
  }

  get boxed(): KotlinType {
    return this
  }
  get needsKotlinConversion(): boolean {
    return (
      this.keyType.needsKotlinConversion || this.valueType.needsKotlinConversion
    )
  }
  private get jniKeyType(): string {
    return this.keyType.boxed.getCode('c++', { context: 'type-argument' })
  }
  private get jniValueType(): string {
    return this.valueType.boxed.getCode('c++', { context: 'type-argument' })
  }

  fromKotlin(value: string): string {
    return value
  }
  toKotlin(value: string): string {
    return value
  }
  fromCpp(value: string): string {
    const jniKey = this.keyType.boxed.fromCpp('__entry.first')
    const jniValue = this.valueType.boxed.fromCpp('__entry.second')
    const javaMapType = `jni::JMap<${this.jniKeyType}, ${this.jniValueType}>`
    const javaHashMapType = `jni::JHashMap<${this.jniKeyType}, ${this.jniValueType}>`
    return `
[&]() -> jni::local_ref<${javaMapType}> {
  auto __map = ${javaHashMapType}::create(${value}.size());
  for (const auto& __entry : ${value}) {
    __map->put(${indent(jniKey, '    ')}, ${indent(jniValue, '    ')});
  }
  return __map;
}()
`.trim()
  }
  toCpp(value: string): string {
    const cppKey = this.keyType.boxed.toCpp('__entry.first')
    const cppValue = this.valueType.boxed.toCpp('__entry.second')
    const cxxType = this.type.getCode('c++', { context: 'value' })
    return `
[&]() {
  ${cxxType} __map;
  __map.reserve(${value}->size());
  for (const auto& __entry : *${value}) {
    __map.emplace(${indent(cppKey, '    ')}, ${indent(cppValue, '    ')});
  }
  return __map;
}()
`.trim()
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++': {
        const mapType = `jni::JMap<${this.jniKeyType}, ${this.jniValueType}>`
        return getJniReferenceCode(mapType, options.context)
      }
      case 'kotlin':
        // Kotlin passes its public Map through JNI without converting entries.
        return this.type.getCode(language, options)
      default:
        return super.getCode(language, options)
    }
  }

  override getRequiredImports(language: Language): SourceImport[] {
    return [
      ...this.type.getRequiredImports(language),
      ...this.keyType.getRequiredImports(language),
      ...this.valueType.getRequiredImports(language),
    ]
  }
}
