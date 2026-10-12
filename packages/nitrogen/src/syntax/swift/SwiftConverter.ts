import type { Type } from '../types/Type.js'
import { CallbackType } from '../types/CallbackType.js'
import { PromiseType } from '../types/PromiseType.js'
import { getTypeAs } from '../types/getTypeAs.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { ArrayType } from '../types/ArrayType.js'
import { OptionalType } from '../types/OptionalType.js'
import { RecordType } from '../types/RecordType.js'
import { StructType } from '../types/StructType.js'
import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { indent } from '../../utils.js'
import { getImportsCode } from '../getImportCode.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'
import type { SwiftType } from './types/SwiftType.js'

export function getSwiftConverter(type: Type): string {
  const cppType = type.getCode('c++', { fullyQualified: true })
  const swiftType = wrapSwiftType(type).getCode('c++')
  return `SwiftConverter<${cppType}, ${swiftType}>`
}

// Keep the existing throwing stub until every type in a method has a converter.
export function canConvertSwiftType(type: Type): boolean {
  switch (type.kind) {
    case 'number':
    case 'boolean':
    case 'int64':
    case 'uint64':
    case 'array-buffer':
    case 'null':
    case 'string':
    case 'any-json':
    case 'error':
    case 'void':
    case 'hybrid-object':
    case 'enum':
      return true
    case 'array':
      return canConvertSwiftType(getTypeAs(type, ArrayType).itemType)
    case 'optional':
      return canConvertSwiftType(getTypeAs(type, OptionalType).wrappingType)
    case 'promise':
      return canConvertSwiftType(getTypeAs(type, PromiseType).resultingType)
    case 'callback': {
      const callback = getTypeAs(type, CallbackType)
      return [callback.returnType, ...callback.parameters].every(canConvertSwiftType)
    }
    case 'record': {
      const record = getTypeAs(type, RecordType)
      return canConvertSwiftType(record.keyType) && canConvertSwiftType(record.valueType)
    }
    case 'struct':
      return getTypeAs(type, StructType).properties.every(canConvertSwiftType)
    default:
      return false
  }
}

interface SwiftConverterImplementation {
  name: string
  cppType: Type
  swiftType: SwiftType
  fromSwift: string
  toSwift: string
  imports?: SourceImport[]
}

/** Emit the native converter beside the type's JSI converter. */
export function createSwiftConverter({
  name,
  cppType: type,
  swiftType,
  fromSwift,
  toSwift,
  imports = [],
}: SwiftConverterImplementation): SourceFile[] {
  const converterName = `SwiftConverter+${name}`
  const cppType = type.getCode('c++', { fullyQualified: true })
  // Structural types can have a different Swift wrapper in each module.
  let specialization: string
  if (type.kind === 'record') {
    specialization = `SwiftConverter<${cppType}, ${swiftType.getCode('c++')}>`
  } else {
    specialization = `SwiftConverter<${cppType}>`
  }
  const cppImports = type.getRequiredImports('c++')
  const declarationIncludes = getImportsCode(cppImports, 'declaration')
  const implementationIncludes = getImportsCode(
    [...cppImports, ...imports],
    'implementation'
  )

  const cppHeaderCode = `
${createFileMetadataString(`${converterName}.hpp`)}

#pragma once

#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
${declarationIncludes}

namespace margelo::nitro {

  template <>
  struct ${specialization} final {
    using SwiftType = ${swiftType.getCode('c++')};

    static ${cppType} fromSwift(const SwiftType& value);
    static SwiftType toSwift(const ${cppType}& value);
  };

} // namespace margelo::nitro
`.trim()
  const cppImplementationCode = `
${createFileMetadataString(`${converterName}.cpp`)}

#include "${getUmbrellaHeaderName()}"
#include "${converterName}.hpp"
${implementationIncludes}

namespace margelo::nitro {

  ${cppType} ${specialization}::fromSwift(const SwiftType& value) {
    ${indent(fromSwift, '    ')}
  }

  ${specialization}::SwiftType ${specialization}::toSwift(const ${cppType}& value) {
    ${indent(toSwift, '    ')}
  }

} // namespace margelo::nitro
`.trim()
  return [
    {
      name: `${converterName}.hpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: cppHeaderCode,
    },
    {
      name: `${converterName}.cpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: cppImplementationCode,
    },
  ]
}
