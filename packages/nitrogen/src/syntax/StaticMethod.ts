import type { Language } from '../getPlatformSpecs.js'
import {
  Callable,
  type CallableModifiers,
  type MethodBody,
} from './Callable.js'

export class StaticMethod extends Callable {
  readonly kind = 'static'

  getCode(
    language: Language,
    modifiers: CallableModifiers = {},
    body?: MethodBody
  ): string {
    return this.getCallableCode(language, modifiers, body)
  }
}
