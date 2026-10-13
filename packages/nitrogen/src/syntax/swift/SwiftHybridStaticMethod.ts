import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import type { StaticMethod } from '../StaticMethod.js'
import { createSwiftHybridCallable } from './SwiftHybridCallable.js'
import { getSwiftHybridImplementationName } from './SwiftHybridImplementation.js'

interface SwiftHybridStaticMethodOptions {
  spec: HybridObjectSpec<'swift'>
  method: StaticMethod
}

export function createSwiftHybridStaticMethod({
  spec,
  method,
}: SwiftHybridStaticMethodOptions) {
  const implementation = getSwiftHybridImplementationName(spec)
  return createSwiftHybridCallable({
    spec: spec,
    callable: method,
    bridgeMethodName: `__static_${method.name}`,
    isThrowing: true,
    getSwiftInvocation: (args) => {
      const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
      return `try ${implementation}.${method.name}(${argumentsList.join(', ')})`
    },
  })
}
