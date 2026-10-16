import type { Constructor } from '../Constructor.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { StaticMethod } from '../StaticMethod.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import {
  createCppToSwiftCall,
  createSwiftEndpoint,
  getSwiftMethodImports,
  prepareSwiftMethod,
  type SwiftClassMethodOptions,
  type SwiftMethodBridge,
  type SwiftMethodInfo,
} from './SwiftMethodHelpers.js'
import { SwiftHybridObjectType } from './types/SwiftHybridObjectType.js'
import { SwiftRetainedPointerType } from './types/SwiftRetainedPointerType.js'

interface SwiftConstructorOptions {
  spec: HybridObjectSpec<'swift'>
  constructor: Constructor
}

/**
 * The C++ static factory that constructs the Swift implementation.
 * C++ registers it as the JS constructor instead of a C++ constructor.
 */
export class SwiftConstructor extends StaticMethod {
  private readonly implementationClassName: string
  private readonly cppInvocationTarget: string
  private readonly callable: SwiftMethodInfo
  private readonly pointer: SwiftRetainedPointerType

  constructor({ spec, constructor }: SwiftConstructorOptions) {
    const implementation = spec.implementation
    if (implementation == null) {
      throw new Error(
        `${spec.name}: Cannot generate a constructor without a Swift implementation.`
      )
    }
    const returnType = new HybridObjectType(spec)
    const nativeFactory = constructor.toStaticMethod(returnType)
    super(nativeFactory.name, nativeFactory.returnType, nativeFactory.parameters, {
      generated: true,
    })
    this.implementationClassName = implementation.className
    const hybridObjectNames = getHybridObjectName(spec.name)
    this.cppInvocationTarget = `${spec.config.getIosModuleName()}::${hybridObjectNames.HybridTSpecCxx}`
    // Every constructor in a class hierarchy returns the same opaque pointer
    // type, so a derived `_cxx` class can override its base's constructor.
    this.pointer = new SwiftRetainedPointerType(
      new SwiftHybridObjectType(returnType)
    )
    this.callable = prepareSwiftMethod(nativeFactory, {
      isThrowing: true,
      exportedReturnType: this.pointer,
    })
  }

  createBridge(
    cppClassName: string,
    swiftOptions: SwiftClassMethodOptions = {}
  ): SwiftMethodBridge {
    const cppBody = createCppToSwiftCall({
      callable: this.callable,
      getCppInvocation: (args) =>
        `${this.cppInvocationTarget}::${this.name}(${args.join(', ')})`,
      getCppReturnValue: (result) =>
        `${this.pointer.take('c++', result)}.getCxxPart()`,
    })
    const endpoint = createSwiftEndpoint({
      callable: this.callable,
      getSwiftInvocation: (args) => {
        const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
        return `try ${this.implementationClassName}(${argumentsList.join(', ')})`
      },
    })
    const swiftMethod = new StaticMethod(
      this.name,
      endpoint.returnType,
      endpoint.parameters,
      { ...swiftOptions, access: 'public', throwing: false, generated: true }
    )
    const cppRegistration = `
clazz.registerHybridConstructor(&${cppClassName}::${this.name});
`.trim()
    return {
      cppMethods: [{ method: this, body: cppBody }],
      swiftMethod: { method: swiftMethod, body: endpoint.body },
      swiftImports: getSwiftMethodImports(this.callable),
      cppRegistrations: [cppRegistration],
    }
  }
}
