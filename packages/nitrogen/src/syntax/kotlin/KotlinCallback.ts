import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { CallbackType } from '../types/CallbackType.js'
import { addJNINativeRegistration } from './JNINativeRegistrations.js'
import { KotlinCxxBridgedType } from './KotlinCxxBridgedType.js'
import { getImportCode } from '../getImportCode.js'

export function createKotlinCallback(callbackType: CallbackType): SourceFile[] {
  const name = callbackType.specializationName
  const packageName = NitroConfig.current.getAndroidPackage('java/kotlin')
  const kotlinReturnType = callbackType.returnType.getCode('kotlin', {
    context: 'return',
  })
  const kotlinParams = callbackType.parameters.map((p) => {
    const type = p.getCode('kotlin', {
      context: 'parameter',
      isNestedCallbackType: true,
    })
    return `${p.escapedName}: ${type}`
  })
  const kotlinParamTypes = callbackType.parameters.map((p) =>
    p.getCode('kotlin', {
      context: 'parameter',
      isNestedCallbackType: true,
    })
  )
  const kotlinParamsForward = callbackType.parameters.map((p) => p.escapedName)
  const lambdaSignature = `(${kotlinParamTypes.join(', ')}) -> ${kotlinReturnType}`

  const extraImports = callbackType
    .getRequiredImports('kotlin')
    .map((i) => getImportCode(i))
    .filter(isNotDuplicate)

  const kotlinCode = `
${createFileMetadataString(`${name}.kt`)}

package ${packageName}

import androidx.annotation.Keep
import com.facebook.jni.HybridData
import com.facebook.proguard.annotations.DoNotStrip
${extraImports.join('\n')}

/**
 * Represents the JavaScript callback \`${callbackType.jsName}\`.
 * This can be either implemented in C++ (in which case it might be a callback coming from JS),
 * or in Kotlin/Java (in which case it is a native callback).
 */
@DoNotStrip
@Keep
@Suppress("ClassName", "RedundantUnitReturnType")
fun interface ${name}: ${lambdaSignature} {
  /**
   * Call the given JS callback.
   * @throws Throwable if the JS function itself throws an error, or if the JS function/runtime has already been deleted.
   */
  @DoNotStrip
  @Keep
  override fun invoke(${kotlinParams.join(', ')}): ${kotlinReturnType}
}

/**
 * Represents the JavaScript callback \`${callbackType.jsName}\`.
 * This is implemented in C++, via a \`Callback<...>\`.
 * The callback might be coming from JS.
 */
@DoNotStrip
@Keep
@Suppress(
  "KotlinJniMissingFunction", "unused",
  "RedundantSuppression", "RedundantUnitReturnType", "FunctionName",
  "ConvertSecondaryConstructorToPrimary", "ClassName", "LocalVariableName",
)
class ${name}_cxx: ${name} {
  @DoNotStrip
  @Keep
  private val mHybridData: HybridData

  @DoNotStrip
  @Keep
  private constructor(hybridData: HybridData) {
    mHybridData = hybridData
  }

  @DoNotStrip
  @Keep
  override fun invoke(${kotlinParams.join(', ')}): ${kotlinReturnType}
    = invoke_cxx(${kotlinParamsForward.join(',')})

  private external fun invoke_cxx(${kotlinParams.join(', ')}): ${kotlinReturnType}
}

/**
 * Represents the JavaScript callback \`${callbackType.jsName}\`.
 * This is implemented in Java/Kotlin, via a \`${lambdaSignature}\`.
 * The callback is always coming from native.
 */
@DoNotStrip
@Keep
@Suppress("ClassName", "RedundantUnitReturnType", "unused")
class ${name}_java(private val callback: ${lambdaSignature}): ${name} {
  @DoNotStrip
  @Keep
  override fun invoke(${kotlinParams.join(', ')}): ${kotlinReturnType} {
    return this.callback(${kotlinParamsForward.join(', ')})
  }
}
  `.trim()

  const jniInterfaceDescriptor = NitroConfig.current.getAndroidPackage(
    'c++/jni',
    name
  )
  const jniClassDescriptor = NitroConfig.current.getAndroidPackage(
    'c++/jni',
    `${name}_cxx`
  )
  const bridgedReturn = new KotlinCxxBridgedType(callbackType.returnType)
  const cxxNamespace = NitroConfig.current.getCxxNamespace('c++')
  const typename = callbackType.getCode('c++', { context: 'value' })
  const cppParameterType = callbackType.getCode('c++', {
    context: 'parameter',
  })

  // call() Java -> C++
  const cppParams = callbackType.parameters.map((p) => {
    const bridge = new KotlinCxxBridgedType(p)
    const type = bridge.asJniReferenceType('alias')
    return `${type} ${p.escapedName}`
  })
  const paramsForward = callbackType.parameters.map((p) => {
    const bridge = new KotlinCxxBridgedType(p)
    return bridge.parseFromKotlinToCpp(p.escapedName, 'c++', false)
  })

  // call() C++ -> Java
  const jniParams = callbackType.parameters.map((p) => {
    const type = p.getCode('c++', {
      context: 'parameter',
      isNestedCallbackType: true,
    })
    return `${type} ${p.escapedName}`
  })
  const jniParamsForward = [
    'self()',
    ...callbackType.parameters.map((p) => {
      const bridge = new KotlinCxxBridgedType(p)
      return bridge.parseFromCppToKotlin(p.escapedName, 'c++', false)
    }),
  ]
  // `invoke` overrides `FunctionN.invoke`, so primitive returns need boxing.
  // Its parameters can remain primitive, and `Unit` returns remain `void`.
  const jniSignature = `${bridgedReturn.asJniReferenceType('local', true)}(${callbackType.parameters
    .map((p) => {
      const bridge = new KotlinCxxBridgedType(p)
      return `${bridge.asJniReferenceType('alias')} /* ${p.escapedName} */`
    })
    .join(', ')})`

  let cppCallBody: string
  let jniCallBody: string
  if (callbackType.returnType.kind === 'void') {
    // It returns void
    cppCallBody = `_callback.callAndForget(${paramsForward.join(', ')});`
    jniCallBody = `
static const auto method = javaClassStatic()->getMethod<${jniSignature}>("invoke");
method(${jniParamsForward.join(', ')});
    `.trim()
  } else {
    // It returns a type!
    cppCallBody = `
${callbackType.returnType.getCode('c++', { context: 'value' })} __result = _callback.callSync(${paramsForward.join(', ')});
return ${bridgedReturn.parseFromCppToKotlin('__result', 'c++')};
`.trim()
    jniCallBody = `
static const auto method = javaClassStatic()->getMethod<${jniSignature}>("invoke");
auto __result = method(${jniParamsForward.join(', ')});
return ${bridgedReturn.parseFromKotlinToCpp('__result', 'c++', true)};
    `.trim()
  }

  const fbjniReturnType =
    callbackType.returnType.kind === 'hybrid-object'
      ? bridgedReturn.asJniReferenceType('global')
      : bridgedReturn.asJniReferenceType('local')

  const imports = [
    ...callbackType.getRequiredImports('c++'),
    ...[callbackType.returnType, ...callbackType.parameters].flatMap((type) =>
      new KotlinCxxBridgedType(type).getRequiredImports('c++')
    ),
  ]
  const declarationIncludes = imports
    .map((i) => getImportCode(i, 'declaration'))
    .filter(isNotDuplicate)
  const implementationIncludes = [
    `#include "J${name}.hpp"`,
    ...imports.map((i) => getImportCode(i, 'implementation')),
  ].filter(isNotDuplicate)

  const fbjniCode = `
${createFileMetadataString(`J${name}.hpp`)}

#pragma once

#include <fbjni/fbjni.h>
#include <functional>

${declarationIncludes.join('\n')}

namespace ${cxxNamespace} {

  using namespace facebook;

  /**
   * Represents the Java/Kotlin callback \`${callbackType.getCode('kotlin', { context: 'value' })}\`.
   * This can be passed around between C++ and Java/Kotlin.
   */
  struct J${name} : public jni::JavaClass<J${name}> {
  public:
    static constexpr auto kJavaDescriptor = "L${jniInterfaceDescriptor};";

  public:
    /**
     * Invokes the callback this \`J${name}\` instance holds through JNI.
     */
    ${callbackType.returnType.getCode('c++', { context: 'return' })} invoke(${jniParams.join(', ')}) const;
  };

  /**
   * An implementation of ${name} that is backed by a C++ implementation (using \`Callback<...>\`)
   */
  class J${name}_cxx final : public jni::HybridClass<J${name}_cxx, J${name}> {
  public:
    static jni::local_ref<J${name}::javaobject> fromCpp(const ${typename}& callback);
    static jni::local_ref<J${name}::javaobject> fromCpp(${cppParameterType} callback);

  public:
    /**
     * Invokes the C++ \`Callback<...>\` this \`J${name}_cxx\` instance holds.
     */
    ${fbjniReturnType} invoke_cxx(${cppParams.join(', ')});

  public:
    [[nodiscard]]
    inline const ${typename}& getCallback() const {
      return _callback;
    }

  public:
    static constexpr auto kJavaDescriptor = "L${jniClassDescriptor};";
    static void registerNatives();

  private:
    explicit J${name}_cxx(const ${typename}& callback);

  private:
    friend HybridBase;
    ${typename} _callback;
  };

} // namespace ${cxxNamespace}
  `.trim()

  const fbjniImplementationCode = `
${createFileMetadataString(`J${name}.cpp`)}

${implementationIncludes.join('\n')}

namespace ${cxxNamespace} {

  ${callbackType.returnType.getCode('c++', { context: 'return' })} J${name}::invoke(${jniParams.join(', ')}) const {
    ${indent(jniCallBody, '    ')}
  }

  jni::local_ref<J${name}::javaobject> J${name}_cxx::fromCpp(const ${typename}& callback) {
    return newObjectCxxArgs(callback);
  }

  jni::local_ref<J${name}::javaobject> J${name}_cxx::fromCpp(${cppParameterType} callback) {
    return fromCpp(callback.escape());
  }

  ${fbjniReturnType} J${name}_cxx::invoke_cxx(${cppParams.join(', ')}) {
    ${indent(cppCallBody, '    ')}
  }

  void J${name}_cxx::registerNatives() {
    registerHybrid({makeNativeMethod("invoke_cxx", J${name}_cxx::invoke_cxx)});
  }

  J${name}_cxx::J${name}_cxx(const ${typename}& callback): _callback(callback) { }

} // namespace ${cxxNamespace}
  `.trim()

  // Make sure we register all native JNI methods on app startup
  addJNINativeRegistration({
    namespace: cxxNamespace,
    className: `J${name}_cxx`,
    import: {
      language: 'c++',
      declaration: { name: `J${name}.hpp`, space: 'user' },
    },
  })

  const files: SourceFile[] = []
  files.push({
    content: kotlinCode,
    language: 'kotlin',
    name: `${name}.kt`,
    subdirectory: NitroConfig.current.getAndroidPackageDirectory(),
    platform: 'android',
  })
  files.push({
    content: fbjniCode,
    language: 'c++',
    name: `J${name}.hpp`,
    subdirectory: [],
    platform: 'android',
  })
  files.push({
    content: fbjniImplementationCode,
    language: 'c++',
    name: `J${name}.cpp`,
    subdirectory: [],
    platform: 'android',
  })
  return files
}
