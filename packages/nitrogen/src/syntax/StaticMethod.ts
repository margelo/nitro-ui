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
        if (modifiers.classDefinitionName == null) {
          signature = `static ${signature}`
        }
        if (modifiers.inline) signature = `inline ${signature}`
        if (modifiers.noexcept) signature = `${signature} noexcept`
        return this.getCodeWithBody(language, signature, body)
      }
      case 'swift': {
        const params = this.parameters.map((parameter) =>
          parameter.getCode('swift')
        )
        const returnType = this.returnType.getCode('swift', { context: 'return' })
        let signature = `static func ${name}(${params.join(', ')}) throws -> ${returnType}`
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
