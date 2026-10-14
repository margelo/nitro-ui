import type { Constructor } from '../Constructor.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import type { SwiftArgument } from './SwiftCallable.js'
import { SwiftStaticMethod } from './SwiftStaticMethod.js'

interface SwiftConstructorOptions {
  spec: HybridObjectSpec<'swift'>
  constructor: Constructor
}

/** The callable emitted for a constructor is a static factory. */
export class SwiftConstructor extends SwiftStaticMethod {
  constructor({ spec, constructor }: SwiftConstructorOptions) {
    if (spec.implementation == null) {
      throw new Error(
        `${spec.name}: Cannot generate a constructor without a Swift implementation.`
      )
    }
    const returnType = new HybridObjectType(spec)
    const factory = constructor.toStaticMethod(returnType, '__constructor')
    super({ spec: spec, method: factory })
  }

  protected override getSwiftInvocation(args: SwiftArgument[]): string {
    const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
    return `try ${this.implementationClassName}(${argumentsList.join(', ')})`
  }
}
