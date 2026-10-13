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

  constructor(...args: CallableArguments) {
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
    const name = modifiers.name ?? this.name

    switch (language) {
      case 'c++': {
        const returnType = this.returnType.getCode('c++', { context: 'return' })
        const params = this.parameters.map((parameter) =>
          parameter.getCode('c++')
        )
        let qualifiedName: string
        if (modifiers.classDefinitionName) {
          qualifiedName = `${modifiers.classDefinitionName}::${name}`
        } else {
          qualifiedName = name
        }
        let signature = `${returnType} ${qualifiedName}(${params.join(', ')})`
        if (modifiers.inline) signature = `inline ${signature}`
        if (modifiers.virtual) signature = `virtual ${signature}`
        if (modifiers.noexcept) signature = `${signature} noexcept`
        if (modifiers.override) signature = `${signature} override`
        if (body == null && modifiers.virtual) signature = `${signature} = 0`
        return this.getCodeWithBody(language, signature, body)
      }
      case 'swift': {
        const params = this.parameters.map((parameter) =>
          parameter.getCode('swift')
        )
        const returnType = this.returnType.getCode('swift', { context: 'return' })
        let signature = `func ${name}(${params.join(', ')}) throws -> ${returnType}`
        if (modifiers.inline) {
          signature = `
@inline(__always)
${signature}
`.trim()
        }
        return this.getCodeWithBody(language, signature, body)
      }
      case 'kotlin': {
        const params = this.parameters.map((parameter) =>
          parameter.getCode('kotlin')
        )
        const returnType = this.returnType.getCode('kotlin', { context: 'return' })
        let signature = `fun ${name}(${params.join(', ')}): ${returnType}`
        if (modifiers.inline) signature = `inline ${signature}`
        if (modifiers.override) signature = `override ${signature}`
        if (modifiers.virtual) signature = `abstract ${signature}`
        if (modifiers.doNotStrip) {
          signature = `
@DoNotStrip
@Keep
${signature}
`.trim()
        }
        return this.getCodeWithBody(language, signature, body)
      }
      default:
        throw new Error(`Language ${language} is not yet supported for methods!`)
    }
  }
}
