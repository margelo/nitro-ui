import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { Method } from '../Method.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import type {
  SwiftArgument,
  SwiftCallable,
  SwiftCallableBridgeCode,
} from './SwiftCallable.js'
import {
  createSwiftCallableBridge,
  createSwiftCallableParameters,
  type SwiftCallableParameter,
} from './SwiftHybridCallable.js'
import type { SwiftType } from './types/SwiftType.js'
import { wrapSwiftType } from './wrapSwiftType.js'

interface SwiftHybridMethodOptions {
  spec: HybridObjectSpec<'swift'>
  method: Method
  accessor?: { kind: 'getter' | 'setter'; name: string }
}

export class SwiftHybridMethod extends Method implements SwiftCallable {
  readonly nativeMethod: Method
  override readonly returnType: SwiftType
  private readonly spec: HybridObjectSpec<'swift'>
  private readonly accessor: SwiftHybridMethodOptions['accessor']
  private readonly swiftParameters: SwiftCallableParameter[]

  constructor({ spec, method, accessor }: SwiftHybridMethodOptions) {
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
    this.accessor = accessor
    this.swiftParameters = parameters
  }

  getBridgeCode(): SwiftCallableBridgeCode {
    const cppClassName = getHybridObjectName(this.spec.name).HybridTSpecSwift
    const registrationKind = this.accessor?.kind ?? 'method'
    const registrationMethod = {
      method: 'registerHybridMethod',
      getter: 'registerHybridGetter',
      setter: 'registerHybridSetter',
    }[registrationKind]
    const registrationName = this.accessor?.name ?? this.nativeMethod.name
    const cppRegistration = `
prototype.${registrationMethod}("${registrationName}", &${cppClassName}::${this.name});
`.trim()
    return createSwiftCallableBridge({
      nativeCallable: this.nativeMethod,
      swiftCallable: this,
      swiftResultType: this.returnType,
      parameters: this.swiftParameters,
      bridgeMethodName: this.nativeMethod.name,
      cppClassName: cppClassName,
      cppDeclaration: this.nativeMethod.getCode('c++', { override: true }),
      cppMethodRegistrations: [cppRegistration],
      swiftMethodModifiers: 'final',
      isThrowing: this.accessor == null,
      getCppInvocation: (args) =>
        `_swiftPart.${this.nativeMethod.name}(${args.join(', ')})`,
      getSwiftInvocation: (args) => this.getSwiftInvocation(args),
    })
  }

  private getSwiftInvocation(args: SwiftArgument[]): string {
    if (this.accessor == null) {
      const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
      return `try __implementation.${this.nativeMethod.name}(${argumentsList.join(', ')})`
    }
    switch (this.accessor.kind) {
      case 'getter':
        return `__implementation.${this.accessor.name}`
      case 'setter': {
        const argument = args[0]
        if (argument == null) {
          throw new Error('A Swift property setter requires a value parameter.')
        }
        return `__implementation.${this.accessor.name} = ${argument.code}`
      }
    }
  }
}
