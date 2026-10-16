import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { StaticMethod } from '../StaticMethod.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import {
  createCppToSwiftCall,
  createSwiftEndpoint,
  getSwiftMethodImports,
  prepareSwiftMethod,
  type SwiftClassMethodOptions,
  type SwiftMethodBridge,
  type SwiftMethodInfo,
} from './SwiftMethodHelpers.js'

interface SwiftStaticMethodOptions {
  spec: HybridObjectSpec<'swift'>
  method: StaticMethod
}

/** The C++ static method that calls its Swift implementation's `class func`. */
export class SwiftStaticMethod extends StaticMethod {
  private readonly implementationClassName: string
  private readonly cppInvocationTarget: string
  private readonly callable: SwiftMethodInfo

  constructor({ spec, method }: SwiftStaticMethodOptions) {
    const implementation = spec.implementation
    if (implementation == null) {
      throw new Error(
        `${spec.name}: Cannot generate a static method without a Swift implementation.`
      )
    }
    super(method.name, method.returnType, method.parameters)
    this.implementationClassName = implementation.className
    const hybridObjectNames = getHybridObjectName(spec.name)
    this.cppInvocationTarget = `${spec.config.getIosModuleName()}::${hybridObjectNames.HybridTSpecCxx}`
    this.callable = prepareSwiftMethod(method, { isThrowing: true })
  }

  createBridge(
    cppClassName: string,
    swiftOptions: SwiftClassMethodOptions = {}
  ): SwiftMethodBridge {
    const cppBody = createCppToSwiftCall({
      callable: this.callable,
      getCppInvocation: (args) =>
        `${this.cppInvocationTarget}::${this.name}(${args.join(', ')})`,
    })
    const endpoint = createSwiftEndpoint({
      callable: this.callable,
      getSwiftInvocation: (args) => {
        const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
        return `try ${this.implementationClassName}.${this.name}(${argumentsList.join(', ')})`
      },
    })
    const swiftMethod = new StaticMethod(
      this.name,
      endpoint.returnType,
      endpoint.parameters,
      { ...swiftOptions, access: 'public', throwing: false, generated: true }
    )
    const cppRegistration = `
clazz.registerHybridStaticMethod("${this.name}", &${cppClassName}::${this.name});
`.trim()
    return {
      cppMethods: [{ method: this, body: cppBody }],
      swiftMethod: { method: swiftMethod, body: endpoint.body },
      swiftImports: getSwiftMethodImports(this.callable),
      cppRegistrations: [cppRegistration],
    }
  }
}
