import { InstanceMethod } from '../InstanceMethod.js'
import {
  createCppToSwiftCall,
  createSwiftEndpoint,
  getSwiftMethodImports,
  prepareSwiftMethod,
  type SwiftArgument,
  type SwiftMethodBridge,
  type SwiftMethodInfo,
} from './SwiftMethodHelpers.js'

interface SwiftInstanceMethodOptions {
  method: InstanceMethod
  accessor?: { kind: 'getter' | 'setter'; name: string }
}

/** The C++ override of an instance method or accessor that calls its Swift implementation. */
export class SwiftInstanceMethod extends InstanceMethod {
  private readonly accessor: SwiftInstanceMethodOptions['accessor']
  private readonly callable: SwiftMethodInfo

  constructor({ method, accessor }: SwiftInstanceMethodOptions) {
    super(method.name, method.returnType, method.parameters, {
      override: true,
    })
    this.accessor = accessor
    // Accessors cannot throw, so they return their values directly.
    this.callable = prepareSwiftMethod(method, { isThrowing: accessor == null })
  }

  createBridge(cppClassName: string): SwiftMethodBridge {
    const cppBody = createCppToSwiftCall({
      callable: this.callable,
      getCppInvocation: (args) => `_swiftPart.${this.name}(${args.join(', ')})`,
    })
    const endpoint = createSwiftEndpoint({
      callable: this.callable,
      getSwiftInvocation: (args) => this.getSwiftInvocation(args),
    })
    const swiftMethod = new InstanceMethod(
      this.name,
      endpoint.returnType,
      endpoint.parameters,
      { access: 'public', final: true, throwing: false, generated: true }
    )
    const registrationKind = this.accessor?.kind ?? 'method'
    const registrationMethod = {
      method: 'registerHybridMethod',
      getter: 'registerHybridGetter',
      setter: 'registerHybridSetter',
    }[registrationKind]
    const registrationName = this.accessor?.name ?? this.name
    const cppRegistration = `
clazz.${registrationMethod}("${registrationName}", &${cppClassName}::${this.name});
`.trim()
    return {
      cppMethods: [{ method: this, body: cppBody }],
      swiftMethod: { method: swiftMethod, body: endpoint.body },
      swiftImports: getSwiftMethodImports(this.callable),
      cppRegistrations: [cppRegistration],
    }
  }

  private getSwiftInvocation(args: SwiftArgument[]): string {
    if (this.accessor == null) {
      const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
      return `try __implementation.${this.name}(${argumentsList.join(', ')})`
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
