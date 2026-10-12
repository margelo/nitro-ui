import type { Type } from '../types/Type.js'
import { CallbackType } from '../types/CallbackType.js'
import { PromiseType } from '../types/PromiseType.js'
import { getTypeAs } from '../types/getTypeAs.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { ArrayType } from '../types/ArrayType.js'
import { OptionalType } from '../types/OptionalType.js'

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
