import type { Language } from '../../../getPlatformSpecs.js'
import { indent } from '../../../utils.js'
import type { SourceImport } from '../../SourceFile.js'
import { PromiseType } from '../../types/PromiseType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { wrapKotlinType } from '../wrapKotlinType.js'
import { getJniReferenceCode, type KotlinType } from './KotlinType.js'

export class KotlinPromiseType extends PromiseType implements KotlinType {
  override readonly resultingType: KotlinType
  readonly needsKotlinConversion = false

  constructor(readonly type: PromiseType) {
    const resultingType = wrapKotlinType(type.resultingType)
    super(resultingType)
    this.resultingType = resultingType
  }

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
    let resolveListenerCode: string
    if (this.resultingType.kind === 'void') {
      // void: resolve()
      resolveListenerCode = `
${value}->addOnResolvedListener([=]() {
  __promise->cthis()->resolve(JUnit::instance());
});
`.trim()
    } else {
      // T: resolve(T)
      const resolvingType = this.type.resultingType.getCode('c++', {
        context: 'type-argument',
      })
      const jniResult = this.resultingType.boxed.fromCpp('__result')
      resolveListenerCode = `
${value}->addOnResolvedListener([=](const ${resolvingType}& __result) {
  __promise->cthis()->resolve(${indent(jniResult, '  ')});
});
`.trim()
    }
    return `
[&]() {
  jni::local_ref<JPromise::javaobject> __localPromise = JPromise::create();
  jni::global_ref<JPromise::javaobject> __promise = jni::make_global(__localPromise);
  ${indent(resolveListenerCode, '  ')}
  ${value}->addOnRejectedListener([=](const std::exception_ptr& __error) {
    auto __jniError = jni::getJavaExceptionForCppException(__error);
    __promise->cthis()->reject(__jniError);
  });
  return __localPromise;
}()
`.trim()
  }
  toCpp(value: string): string {
    const actualCppType = this.type.resultingType.getCode('c++', {
      context: 'type-argument',
    })
    let resolveListenerCode: string
    if (this.resultingType.kind === 'void') {
      // it's a Promise<void>
      resolveListenerCode = `
${value}->cthis()->addOnResolvedListener([=](const jni::alias_ref<jni::JObject>& /* unit */) {
  __promise->resolve();
});
`.trim()
    } else {
      // it's a Promise<T>
      const jniResultType = this.resultingType.boxed.getCode('c++', {
        context: 'type-argument',
      })
      const cppResult = this.resultingType.boxed.toCpp('__result')
      resolveListenerCode = `
${value}->cthis()->addOnResolvedListener([=](const jni::alias_ref<jni::JObject>& __boxedResult) {
  auto __result = jni::static_ref_cast<${jniResultType}>(__boxedResult);
  __promise->resolve(${indent(cppResult, '  ')});
});
`.trim()
    }
    return `
[&]() {
  auto __promise = Promise<${actualCppType}>::create();
  ${indent(resolveListenerCode, '  ')}
  ${value}->cthis()->addOnRejectedListener([=](const jni::alias_ref<jni::JThrowable>& __throwable) {
    jni::JniException __jniError(__throwable);
    __promise->reject(std::make_exception_ptr(__jniError));
  });
  return __promise;
}()
`.trim()
  }
  dereferenceToJObject(value: string): string {
    // jni::HybridClass references dereference with .get()
    return `${value}.get()`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniReferenceCode('JPromise::javaobject', options.context)
      case 'kotlin':
        // Kotlin passes its public Promise through JNI without converting its result.
        return this.type.getCode(language, options)
      default:
        return super.getCode(language, options)
    }
  }

  override getRequiredImports(language: Language): SourceImport[] {
    const imports = this.type.getRequiredImports(language)
    switch (language) {
      case 'c++':
        imports.push({
          language: language,
          declaration: { name: 'NitroModules/JPromise.hpp', space: 'system' },
        })
        if (this.resultingType.kind === 'void') {
          // Promise<void> resolves with JUnit
          imports.push({
            language: language,
            declaration: { name: 'NitroModules/JUnit.hpp', space: 'system' },
          })
        }
        break
    }
    imports.push(...this.resultingType.getRequiredImports(language))
    return imports
  }
}
