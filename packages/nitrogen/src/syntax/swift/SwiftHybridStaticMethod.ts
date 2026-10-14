import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { StaticMethod } from '../StaticMethod.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import type { SwiftCallable, SwiftCallableBridgeCode } from './SwiftCallable.js'
import {
  createSwiftCallableBridge,
  createSwiftCallableParameters,
  type SwiftCallableParameter,
} from './SwiftHybridCallable.js'
import type { SwiftType } from './types/SwiftType.js'
import { wrapSwiftType } from './wrapSwiftType.js'

interface SwiftHybridStaticMethodOptions {
  spec: HybridObjectSpec<'swift'>
  method: StaticMethod
}

export class SwiftHybridStaticMethod
  extends StaticMethod
  implements SwiftCallable
{
  readonly nativeMethod: StaticMethod
  override readonly returnType: SwiftType
  private readonly spec: HybridObjectSpec<'swift'>
  private readonly swiftParameters: SwiftCallableParameter[]

  constructor({ spec, method }: SwiftHybridStaticMethodOptions) {
    const returnType = wrapSwiftType(method.returnType)
    const parameters = createSwiftCallableParameters(method.parameters)
    super(
      `${method.name}_Swift`,
      returnType,
      parameters.map((parameter) => parameter.swift)
    )
    this.nativeMethod = method
    this.returnType = returnType
    this.spec = spec
    this.swiftParameters = parameters
  }

  getBridgeCode(): SwiftCallableBridgeCode {
    const implementation = this.spec.implementation
    if (implementation == null) {
      throw new Error(
        `${this.spec.name}: Cannot generate a static method without a Swift implementation.`
      )
    }
    const hybridObjectNames = getHybridObjectName(this.spec.name)
    const swiftInvocationTarget = `${this.spec.config.getIosModuleName()}::${hybridObjectNames.HybridTSpecCxx}`
    return createSwiftCallableBridge({
      nativeCallable: this.nativeMethod,
      swiftCallable: this,
      swiftResultType: this.returnType,
      parameters: this.swiftParameters,
      bridgeMethodName: this.nativeMethod.name,
      cppClassName: hybridObjectNames.HybridTSpecSwift,
      cppDeclaration: this.nativeMethod.getCode('c++'),
      cppMethodRegistrations: [],
      swiftMethodModifiers: 'static',
      isThrowing: true,
      getCppInvocation: (args) =>
        `${swiftInvocationTarget}::${this.nativeMethod.name}(${args.join(', ')})`,
      getSwiftInvocation: (args) => {
        const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
        return `try ${implementation.className}.${this.nativeMethod.name}(${argumentsList.join(', ')})`
      },
    })
  }
}
