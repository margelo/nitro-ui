import type { SwiftType } from './types/SwiftType.js'

/** Renders the protocols supported by this public Swift value type. */
export function getSwiftConformanceCode(type: SwiftType): string {
  const protocols: string[] = []
  if (type.isEquatable) {
    protocols.push('Equatable')
  }
  if (type.isHashable) {
    protocols.push('Hashable')
  }
  if (type.isSendable) {
    protocols.push('Sendable')
  }
  if (protocols.length === 0) return ''
  return `
: ${protocols.join(', ')}
`.trim()
}
