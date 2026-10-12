import type { Type } from '../types/Type.js'
import { CallbackType } from '../types/CallbackType.js'
import { PromiseType } from '../types/PromiseType.js'
import { getTypeAs } from '../types/getTypeAs.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { ArrayType } from '../types/ArrayType.js'
import { OptionalType } from '../types/OptionalType.js'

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
    default:
      return false
  }
}
