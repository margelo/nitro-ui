import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import type { Constructor } from '../Constructor.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { createSwiftHybridCallable } from './SwiftHybridCallable.js'
import { getSwiftHybridImplementationName } from './SwiftHybridImplementation.js'

interface SwiftHybridConstructorOptions {
  spec: HybridObjectSpec<'swift'>
  constructor: Constructor
}

export function createSwiftHybridConstructor({
  spec,
  constructor,
}: SwiftHybridConstructorOptions) {
  const implementation = getSwiftHybridImplementationName(spec)
  // The C++ bridge exposes native construction through a static factory adapter.
  const factory = constructor.toStaticMethod(new HybridObjectType(spec))
  return createSwiftHybridCallable({
    spec: spec,
    callable: factory,
    bridgeMethodName: '__constructor',
    isThrowing: true,
    getSwiftInvocation: (args) => {
      const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
      return `try ${implementation}(${argumentsList.join(', ')})`
    },
  })
}
