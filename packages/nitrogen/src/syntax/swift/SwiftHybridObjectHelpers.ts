import { escapeCppName } from '../helpers.js'
import type { HybridObjectType } from '../types/HybridObjectType.js'

export function getHybridObjectBridgeNames(type: HybridObjectType) {
  const strongPointerAlias = escapeCppName(type.getCode('c++', { context: 'value' }))
  const weakPointerAlias = escapeCppName(
    type.getCode('c++', { context: 'value', mode: 'weak' })
  )
  return {
    strong: strongPointerAlias,
    weak: weakPointerAlias,
    create: `create_${strongPointerAlias}`,
    get: `get_${strongPointerAlias}`,
    weakify: `weakify_${strongPointerAlias}`,
  }
}
