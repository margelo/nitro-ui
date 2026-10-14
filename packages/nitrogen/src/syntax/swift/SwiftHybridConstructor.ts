import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { Constructor } from '../Constructor.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import type { SwiftCallable, SwiftCallableBridgeCode } from './SwiftCallable.js'
import {
  createSwiftCallableBridge,
  createSwiftCallableParameters,
  type SwiftCallableParameter,
} from './SwiftHybridCallable.js'
import { SwiftHybridObjectType } from './types/SwiftHybridObjectType.js'

interface SwiftHybridConstructorOptions {
  spec: HybridObjectSpec<'swift'>
  constructor: Constructor
}

export class SwiftHybridConstructor
  extends Constructor
  implements SwiftCallable
{
  readonly nativeConstructor: Constructor
  private readonly spec: HybridObjectSpec<'swift'>
  private readonly swiftParameters: SwiftCallableParameter[]

  constructor({ spec, constructor }: SwiftHybridConstructorOptions) {
    const parameters = createSwiftCallableParameters(constructor.parameters)
    super(parameters.map((parameter) => parameter.swift))
    this.nativeConstructor = constructor
    this.spec = spec
    this.swiftParameters = parameters
  }

  getBridgeCode(): SwiftCallableBridgeCode {
    const implementation = this.spec.implementation
    if (implementation == null) {
      throw new Error(
        `${this.spec.name}: Cannot generate a constructor without a Swift implementation.`
      )
    }
    const hybridObjectNames = getHybridObjectName(this.spec.name)
    const swiftInvocationTarget = `${this.spec.config.getIosModuleName()}::${hybridObjectNames.HybridTSpecCxx}`
    // The C++ bridge exposes native construction through static factory adapters.
    const nativeReturnType = new HybridObjectType(this.spec)
    const swiftReturnType = new SwiftHybridObjectType(nativeReturnType)
    const nativeFactory = this.nativeConstructor.toStaticMethod(nativeReturnType)
    const swiftFactory = this.toStaticMethod(swiftReturnType)
    return createSwiftCallableBridge({
      nativeCallable: nativeFactory,
      swiftCallable: swiftFactory,
      swiftResultType: swiftReturnType,
      parameters: this.swiftParameters,
      bridgeMethodName: '__constructor',
      cppClassName: hybridObjectNames.HybridTSpecSwift,
      cppDeclaration: nativeFactory.getCode('c++', { name: '__constructor' }),
      cppMethodRegistrations: [],
      swiftMethodModifiers: 'static',
      isThrowing: true,
      getCppInvocation: (args) =>
        `${swiftInvocationTarget}::__constructor(${args.join(', ')})`,
      getSwiftInvocation: (args) => {
        const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
        return `try ${implementation.className}(${argumentsList.join(', ')})`
      },
    })
  }
}
