import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import type { Constructor } from '../Constructor.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { createSwiftHybridCallable } from './SwiftHybridCallable.js'

interface SwiftHybridConstructorOptions {
  spec: HybridObjectSpec<'swift'>
  constructor: Constructor
}

export function createSwiftHybridConstructor({
  spec,
  constructor,
}: SwiftHybridConstructorOptions) {
  const implementation = spec.implementation
  if (implementation == null) {
    throw new Error(
      `${spec.name}: Cannot generate a constructor without a Swift implementation.`
    )
  }
  // The C++ bridge exposes native construction through a static factory adapter.
  const factory = constructor.toStaticMethod(new HybridObjectType(spec))
  return createSwiftHybridCallable({
    spec: spec,
    callable: factory,
    bridgeMethodName: '__constructor',
    isThrowing: true,
    getSwiftInvocation: (args) => {
      const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
      return `try ${implementation.className}(${argumentsList.join(', ')})`
    },
  })
}
