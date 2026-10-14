import type { Language } from '../../getPlatformSpecs.js'
import type { CallableArguments, MethodBody } from '../Callable.js'
import { Method, type MethodModifiers } from '../Method.js'
import { SwiftCallable, type SwiftArgument } from './SwiftCallable.js'

interface SwiftMethodOptions {
  method: Method
  accessor?: { kind: 'getter' | 'setter'; name: string }
}

export class SwiftMethod extends SwiftCallable implements Method {
  readonly kind = 'instance'
  private readonly accessor: SwiftMethodOptions['accessor']

  constructor({ method, accessor }: SwiftMethodOptions) {
    super(method, accessor == null)
    this.accessor = accessor
  }

  getCode(
    language: Language,
    modifiers: MethodModifiers = {},
    body?: MethodBody
  ): string {
    return this.getCallableCode(language, modifiers, body, modifiers)
  }

  protected createCallable(...args: CallableArguments): Method {
    return new Method(...args)
  }

  protected override getNativeModifiers(): MethodModifiers {
    return { override: true }
  }

  protected getCppInvocation(args: string[]): string {
    return `_swiftPart.${this.nativeCallable.name}(${args.join(', ')})`
  }

  protected getSwiftInvocation(args: SwiftArgument[]): string {
    if (this.accessor == null) {
      const argumentsList = args.map((arg) => `${arg.name}: ${arg.code}`)
      return `try __implementation.${this.nativeCallable.name}(${argumentsList.join(', ')})`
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

  override getRegistration(cppClassName: string): string[] {
    const registrationKind = this.accessor?.kind ?? 'method'
    const registrationMethod = {
      method: 'registerHybridMethod',
      getter: 'registerHybridGetter',
      setter: 'registerHybridSetter',
    }[registrationKind]
    const registrationName = this.accessor?.name ?? this.nativeCallable.name
    const cppRegistration = `
prototype.${registrationMethod}("${registrationName}", &${cppClassName}::${this.name});
`.trim()
    return [cppRegistration]
  }
}
