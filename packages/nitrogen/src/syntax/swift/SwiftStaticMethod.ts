import type { Language } from '../../getPlatformSpecs.js'
import type {
  CallableArguments,
  CallableModifiers,
  MethodBody,
} from '../Callable.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { StaticMethod } from '../StaticMethod.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { SwiftCallable, type SwiftArgument } from './SwiftCallable.js'

interface SwiftStaticMethodOptions {
  spec: HybridObjectSpec<'swift'>
  method: StaticMethod
}

export class SwiftStaticMethod extends SwiftCallable implements StaticMethod {
  readonly kind = 'static'
  protected readonly implementationClassName: string
  private readonly cppInvocationTarget: string

  constructor({ spec, method }: SwiftStaticMethodOptions) {
    super(method, true)
    const implementation = spec.implementation
    if (implementation == null) {
      throw new Error(
        `${spec.name}: Cannot generate a static method without a Swift implementation.`
      )
    }
    this.implementationClassName = implementation.className
    const hybridObjectNames = getHybridObjectName(spec.name)
    this.cppInvocationTarget = `${spec.config.getIosModuleName()}::${hybridObjectNames.HybridTSpecCxx}`
  }

  getCode(
    language: Language,
    modifiers: CallableModifiers = {},
    body?: MethodBody
  ): string {
    return this.getCallableCode(language, modifiers, body)
  }

  protected createCallable(...args: CallableArguments): StaticMethod {
    return new StaticMethod(...args)
  }

  protected getCppInvocation(args: string[]): string {
    return `${this.cppInvocationTarget}::${this.nativeCallable.name}(${args.join(', ')})`
  }

  protected getSwiftInvocation(args: SwiftArgument[]): string {
    const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
    return `try ${this.implementationClassName}.${this.nativeCallable.name}(${argumentsList.join(', ')})`
  }
}
