import type { Language } from '../../../getPlatformSpecs.js'
import { indent } from '../../../utils.js'
import type { SourceImport } from '../../SourceFile.js'
import { ArrayType } from '../../types/ArrayType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { wrapKotlinType } from '../wrapKotlinType.js'
import { getJniReferenceCode, type KotlinType } from './KotlinType.js'

export class KotlinArrayType extends ArrayType implements KotlinType {
  override readonly itemType: KotlinType

  constructor(readonly type: ArrayType) {
    const itemType = wrapKotlinType(type.itemType)
    super(itemType)
    this.itemType = itemType
  }

  get boxed(): KotlinType {
    return this
  }
  get needsKotlinConversion(): boolean {
    return this.itemType.needsKotlinConversion
  }
  get jniArrayType(): string {
    const itemType = this.itemType.getCode('c++', { context: 'type-argument' })
    return (
      this.itemType.jniPrimitiveArrayType ?? `jni::JArrayClass<${itemType}>`
    )
  }

  fromKotlin(value: string): string {
    if (this.needsKotlinConversion) {
      const item = this.itemType.fromKotlin(`${value}[i]`)
      return `Array(${value}.size) { i -> ${item} }`
    }
    return value
  }
  toKotlin(value: string): string {
    if (this.needsKotlinConversion) {
      const item = this.itemType.toKotlin(`${value}[i]`)
      return `Array(${value}.size) { i -> ${item} }`
    }
    return value
  }
  fromCpp(value: string): string {
    const arrayType = this.jniArrayType
    const arrayReference = this.getCode('c++', { context: 'value' })
    if (this.itemType.jniPrimitiveArrayType != null) {
      // primitive arrays can be constructed more efficiently with region/batch access.
      // no need to iterate through the entire array.
      return `
[&]() {
  size_t __size = ${value}.size();
  ${arrayReference} __array = ${arrayType}::newArray(__size);
  __array->setRegion(0, __size, ${value}.data());
  return __array;
}()
`.trim()
    }
    // other arrays need to loop through.
    // we wrap the lambda with a parameter (`__input`) so that nested arrays
    // don't end up shadowing `__element` in their own initializers
    // (which would be `const auto& __element = __element[__i]`,
    //  an invalid self-referential `auto`-type deduction).
    // `auto&&` is a forwarding reference so it binds to both const and
    // non-const inputs across nesting levels.
    const jniElement = this.itemType.fromCpp('__element')
    const jniObject = this.itemType.dereferenceToJObject('__elementJni')
    return `
[&](auto&& __input) {
  size_t __size = __input.size();
  ${arrayReference} __array = ${arrayType}::newArray(__size);
  for (size_t __i = 0; __i < __size; __i++) {
    const auto& __element = __input[__i];
    auto __elementJni = ${indent(jniElement, '    ')};
    __array->setElement(__i, ${jniObject});
  }
  return __array;
}(${value})
`.trim()
  }
  toCpp(value: string): string {
    const itemType = this.type.itemType.getCode('c++', {
      context: 'type-argument',
    })
    if (this.itemType.jniPrimitiveArrayType != null) {
      // primitive arrays can use region/batch access,
      // which we can use to construct the vector directly instead of looping through it.
      return `
[&]() {
  size_t __size = ${value}->size();
  std::vector<${itemType}> __vector(__size);
  ${value}->getRegion(0, __size, __vector.data());
  return __vector;
}()
`.trim()
    }
    // other arrays need to loop through.
    // we wrap the lambda with a parameter (`__input`) so that nested arrays
    // don't end up shadowing `__element` in their own initializers
    // (which would be `auto __element = __element->getElement(__i)`,
    //  an invalid self-referential `auto`-type deduction).
    // `auto&&` is a forwarding reference so it binds to both const and
    // non-const inputs across nesting levels (and to JNI `local_ref`s,
    // which expose non-const `getElement(...)`).
    const cppElement = this.itemType.toCpp('__element')
    return `
[&](auto&& __input) {
  size_t __size = __input->size();
  std::vector<${itemType}> __vector;
  __vector.reserve(__size);
  for (size_t __i = 0; __i < __size; __i++) {
    auto __element = __input->getElement(__i);
    __vector.push_back(${indent(cppElement, '    ')});
  }
  return __vector;
}(${value})
`.trim()
  }
  dereferenceToJObject(value: string): string {
    return `*${value}`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniReferenceCode(this.jniArrayType, options.context)
      default:
        return super.getCode(language, options)
    }
  }

  override getRequiredImports(language: Language): SourceImport[] {
    return [
      ...this.type.getRequiredImports(language),
      ...this.itemType.getRequiredImports(language),
    ]
  }
}
