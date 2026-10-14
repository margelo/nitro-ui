import { indent } from '../../utils.js'
import { getAllTypes } from '../getAllTypes.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { InstanceMethod } from '../InstanceMethod.js'
import { Property } from '../Property.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { createFbjniHybridObject } from './FbjniHybridObject.js'
import { wrapKotlinType } from './wrapKotlinType.js'
import { getImportCode } from '../getImportCode.js'

export function createKotlinHybridObject(spec: HybridObjectSpec): SourceFile[] {
  const name = getHybridObjectName(spec.name)
  const properties = spec.properties
    .map((p) => getPropertyForwardImplementation(p))
    .join('\n\n')
  const methods = spec.methods
    .map((m) => getMethodForwardImplementation(m))
    .join('\n\n')

  const extraImports: SourceImport[] = [
    ...spec.properties.flatMap((p) => p.getRequiredImports('kotlin')),
    ...spec.methods.flatMap((m) => m.getRequiredImports('kotlin')),
    ...spec.baseTypes.flatMap((b) =>
      new HybridObjectType(b).getRequiredImports('kotlin')
    ),
    {
      name: 'com.margelo.nitro.core.HybridObject',
      language: 'kotlin',
    },
  ]
  let kotlinBase: string
  let cxxPartBase: string
  if (spec.baseTypes.length > 0) {
    if (spec.baseTypes.length > 1) {
      throw new Error(
        `${name.T}: Inheriting from multiple HybridObject bases is not yet supported in Kotlin!`
      )
    }
    const base = spec.baseTypes[0]!
    const baseHybrid = new HybridObjectType(base)
    kotlinBase = baseHybrid.getCode('kotlin', { context: 'value' })
    cxxPartBase = `${kotlinBase}.CxxPart`
  } else {
    kotlinBase = 'HybridObject'
    cxxPartBase = 'HybridObject.CxxPart'
  }

  const imports = extraImports
    .map((i) => getImportCode(i))
    .filter(isNotDuplicate)

  const javaPackage = spec.config.getAndroidPackage('java/kotlin')

  // 1. Create Kotlin abstract class definition
  const abstractClassCode = `
${createFileMetadataString(`${name.HybridTSpec}.kt`)}

package ${javaPackage}

import androidx.annotation.Keep
import com.facebook.jni.HybridData
import com.facebook.proguard.annotations.DoNotStrip
import dalvik.annotation.optimization.FastNative
${imports.join('\n')}

/**
 * A Kotlin class representing the ${spec.name} HybridObject.
 * Implement this abstract class to create Kotlin-based instances of ${spec.name}.
 */
@DoNotStrip
@Keep
@Suppress(
  "KotlinJniMissingFunction", "unused",
  "RedundantSuppression", "RedundantUnitReturnType", "SimpleRedundantLet",
  "LocalVariableName", "PropertyName", "PrivatePropertyName", "FunctionName"
)
abstract class ${name.HybridTSpec}: ${kotlinBase}() {
  // Properties
  ${indent(properties, '  ')}

  // Methods
  ${indent(methods, '  ')}

  // Default implementation of \`HybridObject.toString()\`
  override fun toString(): String {
    return "[HybridObject ${name.T}]"
  }

  // C++ backing class
  @DoNotStrip
  @Keep
  protected open class CxxPart(javaPart: ${name.HybridTSpec}): ${cxxPartBase}(javaPart) {
    // C++ ${name.JHybridTSpec}::CxxPart::initHybrid(...)
    @FastNative
    external override fun initHybrid(): HybridData
  }
  override fun createCxxPart(): CxxPart {
    return CxxPart(this)
  }

  companion object {
    protected const val TAG = "${name.HybridTSpec}"
  }
}
  `.trim()

  // 2. Create C++ (fbjni) bindings
  const cppFiles = createFbjniHybridObject(spec)

  // 3. Create enums or structs in Kotlin
  const extraFiles = getAllTypes(spec)
    .map((type) => wrapKotlinType(type))
    .flatMap((t) => t.getExtraFiles())

  const files: SourceFile[] = []
  files.push({
    content: abstractClassCode,
    language: 'kotlin',
    name: `${name.HybridTSpec}.kt`,
    subdirectory: spec.config.getAndroidPackageDirectory(),
    platform: 'android',
  })
  files.push(...cppFiles)
  files.push(...extraFiles)

  return files
}

function getMethodForwardImplementation(method: InstanceMethod): string {
  const returnType = wrapKotlinType(method.returnType)
  const parameters = method.parameters.map((p) => ({
    name: p.name,
    type: wrapKotlinType(p.type),
  }))
  const requiresBridge =
    returnType.needsKotlinConversion ||
    parameters.some((p) => p.type.needsKotlinConversion)

  if (requiresBridge) {
    const paramsSignature = parameters.map((p) => {
      const type = p.type.getCode('kotlin', { context: 'parameter' })
      return `${p.name}: ${type}`
    })
    const paramsForward = parameters.map((p) =>
      p.type.convert(p.name, { from: 'c++', to: 'kotlin', in: 'kotlin' })
    )
    const returnForward = returnType.convert('__result', {
      from: 'kotlin',
      to: 'c++',
      in: 'kotlin',
    })
    const kotlinReturnType = returnType.getCode('kotlin', { context: 'return' })
    const declaration = new InstanceMethod(
      method.name,
      method.returnType,
      method.parameters,
      {
        pureVirtual: true,
      }
    )
    const code = declaration.getDeclaration('kotlin')
    return `
${code}

@DoNotStrip
@Keep
private fun ${method.name}_cxx(${paramsSignature.join(', ')}): ${kotlinReturnType} {
  val __result = ${method.name}(${paramsForward.join(', ')})
  return ${returnForward}
}
    `.trim()
  } else {
    const declaration = new InstanceMethod(
      method.name,
      method.returnType,
      method.parameters,
      {
        doNotStrip: true,
        pureVirtual: true,
      }
    )
    const code = declaration.getDeclaration('kotlin')
    return code
  }
}

function getPropertyForwardImplementation(property: Property): string {
  const type = wrapKotlinType(property.type)
  if (type.needsKotlinConversion) {
    const kotlinType = type.getCode('kotlin', { context: 'property' })
    const kotlinValue = type.convert(property.name, {
      from: 'kotlin',
      to: 'c++',
      in: 'kotlin',
    })
    const publicValue = type.convert('value', {
      from: 'c++',
      to: 'kotlin',
      in: 'kotlin',
    })
    let keyword = property.isReadonly ? 'val' : 'var'
    let lines: string[] = []
    lines.push(
      `
@Keep
@DoNotStrip
get() {
  return ${indent(kotlinValue, '  ')}
}
    `.trim()
    )
    if (!property.isReadonly) {
      lines.push(
        `
@Keep
@DoNotStrip
set(value) {
  ${property.name} = ${indent(publicValue, '  ')}
}
      `.trim()
      )
    }
    const code = property.getCode('kotlin', {
      virtual: true,
    })
    return `
${code}

private ${keyword} ${property.name}_cxx: ${kotlinType}
  ${indent(lines.join('\n'), '  ')}
    `.trim()
  } else {
    const code = property.getCode('kotlin', {
      doNotStrip: true,
      virtual: true,
    })
    return code
  }
}
