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
import { includeHeader } from '../c++/includeNitroHeader.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'
import type { SwiftType } from './types/SwiftType.js'

/** Structural C++ types can have a different Swift wrapper in each module. */
function needsSwiftTarget(type: Type): boolean {
  switch (type.kind) {
    case 'record':
    case 'variant':
    case 'array':
    case 'optional':
      return true
    case 'promise':
      return needsSwiftTarget(getTypeAs(type, PromiseType).resultingType)
    case 'callback': {
      const callback = getTypeAs(type, CallbackType)
      return [callback.returnType, ...callback.parameters].some(needsSwiftTarget)
    }
    default:
      return false
  }
}

export function getSwiftConverter(type: Type): string {
  const cppType = type.getCode('c++', { fullyQualified: true })
  const target = needsSwiftTarget(type)
    ? `, ${wrapSwiftType(type).getCode('c++')}`
    : ''
  return `SwiftConverter<${cppType}${target}>`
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

/** Emit the native converter beside the type's JSI converter. */
export function createSwiftConverter(
  name: string,
  type: Type,
  swiftType: SwiftType,
  fromSwift: string,
  toSwift: string,
  imports: SourceImport[] = []
): SourceFile[] {
  const specialization = getSwiftConverter(type)
  const converterName = `SwiftConverter+${name}`
  const cppType = type.getCode('c++', { fullyQualified: true })
  const cppIncludes = type
    .getRequiredImports('c++')
    .map((i) => includeHeader(i))
    .filter(isNotDuplicate)
  const includes = imports.map((i) => includeHeader(i)).filter(isNotDuplicate)
  return [
    {
      name: `${converterName}.hpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: `
${createFileMetadataString(`${converterName}.hpp`)}

#pragma once

#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
${cppIncludes.join('\n')}

namespace margelo::nitro {

  template <>
  struct ${specialization} final {
    using SwiftType = ${swiftType.getCode('c++')};

    static ${cppType} fromSwift(const SwiftType& value);
    static SwiftType toSwift(const ${cppType}& value);
  };

} // namespace margelo::nitro
`.trim(),
    },
    {
      name: `${converterName}.cpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: `
${createFileMetadataString(`${converterName}.cpp`)}

#include "${getUmbrellaHeaderName()}"
#include "${converterName}.hpp"
${includes.join('\n')}

namespace margelo::nitro {

  ${cppType} ${specialization}::fromSwift(const SwiftType& value) {
    ${indent(fromSwift, '    ')}
  }

  ${specialization}::SwiftType ${specialization}::toSwift(const ${cppType}& value) {
    ${indent(toSwift, '    ')}
  }

} // namespace margelo::nitro
`.trim(),
    },
  ]
}
