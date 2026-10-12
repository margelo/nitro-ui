import type { Type } from '../types/Type.js'
import { getTypeAs } from '../types/getTypeAs.js'
import { ArrayType } from '../types/ArrayType.js'
import { OptionalType } from '../types/OptionalType.js'

export function getSwiftConverter(type: Type): string {
  return `SwiftConverter<${type.getCode('c++', { fullyQualified: true })}>`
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
      return true
    case 'array':
      return canConvertSwiftType(getTypeAs(type, ArrayType).itemType)
    case 'optional':
      return canConvertSwiftType(getTypeAs(type, OptionalType).wrappingType)
    default:
      return false
  }
}
