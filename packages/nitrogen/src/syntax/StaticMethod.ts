import type { Language } from '../getPlatformSpecs.js'
import {
  Callable,
  type CallableModifiers,
  type MethodBody,
} from './Callable.js'

export interface StaticMethodModifiers extends CallableModifiers {
  virtual?: never
  override?: never
  static?: never
}

export class StaticMethod extends Callable {
  readonly kind = 'static'

  getCode(
    language: Language,
    modifiers: StaticMethodModifiers = {},
    body?: MethodBody
  ): string {
    return this.render(language, { ...modifiers, kind: 'static' }, body)
  }
}
