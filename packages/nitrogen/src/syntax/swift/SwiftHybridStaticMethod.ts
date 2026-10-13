import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import type { StaticMethod } from '../StaticMethod.js'
import { createSwiftHybridCallable } from './SwiftHybridCallable.js'

interface SwiftHybridStaticMethodOptions {
  spec: HybridObjectSpec<'swift'>
  method: StaticMethod
}

export function createSwiftHybridStaticMethod({
  spec,
  method,
}: SwiftHybridStaticMethodOptions) {
  const implementation = spec.implementation
  if (implementation == null) {
    throw new Error(
      `${spec.name}: Cannot generate a static method without a Swift implementation.`
    )
  }
  return createSwiftHybridCallable({
    spec: spec,
    callable: method,
    bridgeMethodName: method.name,
    isThrowing: true,
    getSwiftInvocation: (args) => {
      const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
      return `try ${implementation.className}.${method.name}(${argumentsList.join(', ')})`
    },
  })
}
