import type { Type, TypeContext } from '../../types/Type.js'

/**
 * A Kotlin representation that crosses JNI.
 *
 * `getCode('kotlin')` renders the Kotlin type JNI calls use, which can differ from
 * the public Kotlin type of the original `Type` (e.g. `Long` for `ULong`).
 * `getCode('c++', { context })` renders its fbjni type: `jni::alias_ref<T>` for
 * `parameter`, `jni::local_ref<T>` for `return` and `value`, and the class `T`
 * for `type-argument`, `property` and `parameter-type` (template arguments and
 * JNI field or method signatures). Primitives render their JNI type in every context.
 *
 * `getExtraFiles()` returns only the Kotlin and fbjni files;
 * the original type provides its C++ declarations.
 */
export interface KotlinType extends Type {
  /**
   * The representation used where JNI requires objects: optionals, records,
   * promise results and callback results. Primitives box themselves, e.g. `jni::JDouble`.
   */
  readonly boxed: KotlinType
  /**
   * The fbjni primitive array holding this type, e.g. `jni::JArrayDouble`.
   * Arrays of other types use `jni::JArrayClass<T>`.
   */
  readonly jniPrimitiveArrayType?: string
  /**
   * The fbjni type a native method returns for a `fromCpp()` result,
   * if it is not `getCode('c++', { context: 'return' })`.
   */
  readonly fromCppReturnType?: string
  /** Whether the public Kotlin API needs conversion to this representation. */
  readonly needsKotlinConversion: boolean
  /** Converts a public Kotlin value to this representation, in Kotlin. */
  fromKotlin(value: string): string
  /** Converts this representation to the public Kotlin value, in Kotlin. */
  toKotlin(value: string): string
  /** Converts a C++ value to this JNI representation, in C++. */
  fromCpp(value: string): string
  /** Converts this JNI representation to its C++ value, in C++. */
  toCpp(value: string): string
  /** Dereferences a JNI reference of this type to the object it holds. */
  dereferenceToJObject(value: string): string
}

/** Renders an fbjni object reference for the context it is used in. */
export function getJniReferenceCode(
  jniType: string,
  context: TypeContext
): string {
  switch (context) {
    case 'parameter':
      return `jni::alias_ref<${jniType}>`
    case 'return':
    case 'value':
      return `jni::local_ref<${jniType}>`
    case 'parameter-type':
    case 'property':
    case 'type-argument':
      return jniType
  }
}
