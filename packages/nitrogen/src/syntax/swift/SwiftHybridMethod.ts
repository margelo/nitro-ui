import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import type { Method } from '../Method.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { createSwiftHybridCallable } from './SwiftHybridCallable.js'

interface SwiftHybridMethodOptions {
  spec: HybridObjectSpec<'swift'>
  method: Method
  accessor?: { kind: 'getter' | 'setter'; name: string }
}

export function createSwiftHybridMethod({
  spec,
  method,
  accessor,
}: SwiftHybridMethodOptions) {
  const bridge = createSwiftHybridCallable({
    spec: spec,
    callable: method,
    bridgeMethodName: method.name,
    isThrowing: accessor == null,
    getSwiftInvocation: (args) => {
      if (accessor == null) {
        const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
        return `try __implementation.${method.name}(${argumentsList.join(', ')})`
      }
      switch (accessor.kind) {
        case 'getter':
          return `__implementation.${accessor.name}`
        case 'setter': {
          const argument = args[0]
          if (argument == null) {
            throw new Error('A Swift property setter requires a value parameter.')
          }
          return `__implementation.${accessor.name} = ${argument.code}`
        }
      }
    },
  })
  const registrationKind = accessor?.kind ?? 'method'
  const registrationMethod = {
    method: 'registerHybridMethod',
    getter: 'registerHybridGetter',
    setter: 'registerHybridSetter',
  }[registrationKind]
  const registrationName = accessor?.name ?? method.name
  const cppClassName = getHybridObjectName(spec.name).HybridTSpecSwift
  const cppSpecializedName = `${method.name}_Swift`
  bridge.cppMethodRegistrations.push(
    `prototype.${registrationMethod}("${registrationName}", &${cppClassName}::${cppSpecializedName});`
  )
  return bridge
}
