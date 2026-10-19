import { indent } from '../../../utils.js'
import {
  SwiftOutPointerType,
  type AllocateOptions,
} from './SwiftOutPointerType.js'

/**
 * Initializes imported C++ storage without requiring exported Swift metadata.
 * TODO: Remove once our minimum Xcode includes https://github.com/swiftlang/swift/pull/93321.
 */
export class SwiftCxxOutPointerType extends SwiftOutPointerType {
  override initialize(
    language: 'swift' | 'c++',
    pointer: string,
    value: string
  ): string {
    switch (language) {
      case 'swift': {
        const type = this.pointee.getCode('swift', { context: 'type-argument' })
        return `${pointer}.initializeMemory(as: ${type}.self, repeating: ${value}, count: 1)`
      }
      case 'c++': {
        const type = this.pointee.getCode('c++', { context: 'type-argument' })
        return `std::construct_at(static_cast<${type}*>(${pointer}), ${value})`
      }
    }
  }

  override tryAllocate(storage: string, invocation: string): string {
    const type = this.pointee.getCode('c++', { context: 'type-argument' })
    const pointerType = this.getCode('c++', { context: 'value' })
    return `
withCxxResult<${type}>([&](${pointerType} ${storage}) {
  return ${indent(invocation, '  ')};
})
`.trim()
  }

  override allocate(
    language: 'swift' | 'c++',
    { storage, body, returnType = 'Void' }: AllocateOptions
  ): string {
    switch (language) {
      case 'swift':
        return super.allocate(language, {
          storage: storage,
          body: body,
          returnType: returnType,
        })
      case 'c++': {
        const type = this.pointee.getCode('c++', { context: 'type-argument' })
        const pointerType = this.getCode('c++', { context: 'value' })
        const initializeCode = body(storage)
        return `
makeCxxValue<${type}>([&](${pointerType} ${storage}) {
  ${indent(initializeCode, '  ')}
})
`.trim()
      }
    }
  }
}
