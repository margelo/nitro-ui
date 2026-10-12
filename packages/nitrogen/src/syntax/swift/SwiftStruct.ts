import { createSwiftConverter, getSwiftConverter } from './SwiftConverter.js'
import { NitroConfig } from '../../config/NitroConfig.js'
import { capitalizeName, indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftStructType } from './types/SwiftStructType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'

export function createSwiftStructBridge(
  swiftType: SwiftStructType
): SourceFile[] {
  const structType = swiftType.type
  const swiftProperties = structType.properties.map(
    (p) => `public let ${p.escapedName}: ${p.getCode('swift')}`
  )
  const swiftInitializerParameters = structType.properties
    .map((p) => `${p.escapedName}: ${p.getCode('swift')}`)
    .join(', ')
  const swiftPropertyInitializers = structType.properties.map(
    (p) => `self.${p.escapedName} = ${p.escapedName}`
  )
  const swiftBridgeInitializerParameters = swiftType.properties
    .map((p) => `_ ${p.escapedName}: ${p.getCode('swift')}`)
    .join(', ')
  const swiftBridgeInitializerArguments = swiftType.properties
    .map((p) => `${p.escapedName}: ${p.toSwift(p.escapedName)}`)
    .join(', ')
  const swiftBridgeGetters = swiftType.properties.map((p) => {
    const swiftGetterBody = `return ${p.fromSwift(`self.${p.escapedName}`)}`
    return `
@_spi(NitroCxx)
public borrowing func get${capitalizeName(p.escapedName)}_cxx() -> ${p.getCode('swift')} {
  ${swiftGetterBody}
}
`.trim()
  })
  const swiftImports = structType.properties
    .flatMap((p) => p.getRequiredImports('swift'))
    .map((i) => `import ${i.name}`)
  const swiftFile: SourceFile = {
    name: `${structType.structName}.swift`,
    language: 'swift',
    platform: 'ios',
    subdirectory: [],
    content: `
${createFileMetadataString(`${structType.structName}.swift`)}

import NitroModulesAppleSwift
import CxxStdlib
import ${NitroConfig.current.getIosModuleName()}AppleCxx
${swiftImports.filter(isNotDuplicate).join('\n')}

@_expose(Cxx)
public struct ${structType.structName} {
  ${indent(swiftProperties.join('\n'), '  ')}

  public init(${swiftInitializerParameters}) {
    ${indent(swiftPropertyInitializers.join('\n'), '    ')}
  }

  @_spi(NitroCxx)
  public static func init_cxx(${swiftBridgeInitializerParameters}) -> Self {
    return Self(${swiftBridgeInitializerArguments})
  }

  ${indent(swiftBridgeGetters.join('\n\n'), '  ')}
}
`.trim(),
  }

  const cppStructType = swiftType.getCode('c++')
  const cppInitializerArguments = swiftType.properties.map(
    (p) =>
      `JSIConverter<${p.getCode('c++')}>::fromJSI(runtime, object.getProperty(runtime, PropNameIDCache::get(runtime, "${p.name}")))`
  )
  const cppPropertyConversions = swiftType.properties.map((p) => {
    const swiftGetterName = `get${capitalizeName(p.escapedName)}_cxx`
    return `object.setProperty(runtime, PropNameIDCache::get(runtime, "${p.name}"), JSIConverter<${p.getCode('c++')}>::toJSI(runtime, value.${swiftGetterName}()));`
  })
  const cppPropertyChecks = swiftType.properties.map(
    (p) =>
      `JSIConverter<${p.getCode('c++')}>::canConvert(runtime, object.getProperty(runtime, PropNameIDCache::get(runtime, "${p.name}")))`
  )
  const fromJSIBody = `
auto object = value.asObject(runtime);
return ${cppStructType}::init_cxx(${cppInitializerArguments.join(', ')});
`.trim()
  const toJSIBody = `
jsi::Object object(runtime);
${cppPropertyConversions.join('\n')}
return object;
`.trim()
  const canConvertBody = `
if (!value.isObject()) return false;
auto object = value.getObject(runtime);
if (!isPlainObject(runtime, object)) return false;
return ${cppPropertyChecks.join(' && ')};
`.trim()
  return [
    swiftFile,
    ...createSwiftConverter(
      swiftType.name,
      structType,
      swiftType,
      `return ${structType.getCode('c++', { fullyQualified: true })}(${structType.properties.map((p) => `${getSwiftConverter(p)}::fromSwift(value.get${capitalizeName(p.escapedName)}_cxx())`).join(', ')});`,
      `return SwiftType::init_cxx(${structType.properties.map((p) => `${getSwiftConverter(p)}::toSwift(value.${p.escapedName})`).join(', ')});`
    ),
    ...createSwiftJSIConverter({
      name: swiftType.name,
      cppType: cppStructType,
      forwardDeclaration: swiftType.forwardDeclaration,
      imports: [
        {
          name: 'NitroModulesCxx/PropNameIDCache.hpp',
          language: 'c++',
          space: 'system',
        },
      ],
      fromJSI: fromJSIBody,
      toJSI: toJSIBody,
      canConvert: canConvertBody,
    }),
  ]
}
