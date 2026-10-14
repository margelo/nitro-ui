import type { Language } from '../getPlatformSpecs.js'
import {
  Callable,
  type CallableArguments,
  type CallableModifiers,
  type MethodBody,
} from './Callable.js'

export interface MethodModifiers extends CallableModifiers {
  virtual?: boolean
  override?: boolean
}

export class Method extends Callable {
  readonly kind = 'instance'

  constructor(...args: CallableArguments<MethodModifiers>) {
    super(...args)
    if (this.name === 'dispose') {
      // dispose() manages the JSI NativeState and cannot be replaced by a spec method.
      throw new Error(
        `\`dispose()\` must not be overridden from TypeScript! You can override \`dispose()\` natively.`
      )
    }
  }

  getCode(
    language: Language,
    modifiers: MethodModifiers = {},
    body?: MethodBody
  ): string {
    return this.getCallableCode(language, modifiers, body, modifiers)
  }
}
