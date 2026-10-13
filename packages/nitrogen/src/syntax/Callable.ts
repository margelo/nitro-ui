import type { CodeNode } from './CodeNode.js'
import type { Language } from '../getPlatformSpecs.js'
import { type SourceFile, type SourceImport } from './SourceFile.js'
import { Parameter } from './Parameter.js'
import type { MethodDeclaration } from 'ts-morph'
import { createType } from './createType.js'
import type { Type } from './types/Type.js'
import { indent } from '../utils.js'

export type MethodBody = string

export interface CallableModifiers {
  /** The name of a generated native binding. */
  name?: string
  /** The class defining an out-of-line C++ implementation. */
  classDefinitionName?: string
  /** Whether this method should be inlineable. */
  inline?: boolean
  /** Whether this method is marked as noexcept. */
  noexcept?: boolean
  /** Whether this Kotlin method must be kept by ProGuard. */
  doNotStrip?: boolean
}

type RenderModifiers = CallableModifiers &
  (
    | { kind: 'instance'; virtual?: boolean; override?: boolean }
    | { kind: 'static' }
  )

export type CallableArguments =
  | [name: string, returnType: Type, parameters: Parameter[]]
  | [declaration: MethodDeclaration, language: Language]

export abstract class Callable implements CodeNode {
  readonly name: string
  readonly returnType: Type
  readonly parameters: Parameter[]

  constructor(...args: CallableArguments) {
    if (args.length === 3) {
      const [name, returnType, parameters] = args
      this.name = name
      this.returnType = returnType
      this.parameters = parameters
    } else {
      const [declaration, language] = args
      const name = declaration.getSymbolOrThrow().getName()
      if (declaration.getOverloads().length > 1) {
        throw new Error(
          `Function overloading is not supported, but \`${name}(...)\` is declared multiple times!`
        )
      }
      const returnType = declaration.getReturnType()
      const isOptional = returnType
        .getUnionTypes()
        .some((type) => type.isUndefined())
      this.name = name
      this.returnType = createType(
        language,
        returnType,
        isOptional,
        declaration.getReturnTypeNode()
      )
      this.parameters = declaration
        .getParameters()
        .map((parameter) => new Parameter(parameter, language))
    }
    if (this.name.startsWith('__')) {
      throw new Error(
        `Method names are not allowed to start with two underscores (__)! (In ${this.jsSignature})`
      )
    }
  }

  abstract getCode(language: Language): string

  get jsSignature(): string {
    const returnType = this.returnType.kind
    const params = this.parameters.map((p) => `${p.name}: ${p.type.kind}`)
    return `${this.name}(${params.join(', ')}): ${returnType}`
  }

  protected render(
    language: Language,
    modifiers: RenderModifiers,
    body?: MethodBody
  ): string {
    body = body?.trim()
    const name = modifiers.name ?? this.name

    switch (language) {
      case 'c++': {
        const returnType = this.returnType.getCode('c++', { context: 'return' })
        const params = this.parameters.map((p) => p.getCode('c++'))

        // C++ modifiers start in the beginning
        let qualifiedName: string
        if (modifiers.classDefinitionName) {
          qualifiedName = `${modifiers.classDefinitionName}::${name}`
        } else {
          qualifiedName = name
        }
        let signature = `${returnType} ${qualifiedName}(${params.join(', ')})`
        if (modifiers.kind === 'static' && modifiers.classDefinitionName == null) {
          signature = `static ${signature}`
        }
        if (modifiers.inline) signature = `inline ${signature}`
        if (modifiers.kind === 'instance' && modifiers.virtual) {
          signature = `virtual ${signature}`
        }
        if (modifiers.noexcept) signature = `${signature} noexcept`
        if (modifiers.kind === 'instance' && modifiers.override) {
          signature = `${signature} override`
        }

        if (body == null) {
          // It's a function declaration (no body)
          if (modifiers.kind === 'instance' && modifiers.virtual) {
            // if it is a virtual function, we have no implementation (= 0)
            signature = `${signature} = 0`
          }
          return `${signature};`
        } else {
          return `
${signature} {
  ${indent(body, '  ')}
}`.trim()
        }
      }
      case 'swift': {
        const params = this.parameters.map((p) => p.getCode('swift'))
        const returnType = this.returnType.getCode('swift', { context: 'return' })
        let signature = `func ${name}(${params.join(', ')}) throws -> ${returnType}`

        if (modifiers.kind === 'static') signature = `static ${signature}`
        if (modifiers.inline) {
          signature = `
@inline(__always)
${signature}
`.trim()
        }

        if (body == null) {
          return signature
        } else {
          return `
${signature} {
  ${indent(body, '  ')}
}`.trim()
        }
      }
      case 'kotlin': {
        const params = this.parameters.map((p) => p.getCode('kotlin'))
        const returnType = this.returnType.getCode('kotlin', { context: 'return' })
        let signature = `fun ${name}(${params.join(', ')}): ${returnType}`

        if (modifiers.inline) signature = `inline ${signature}`
        if (modifiers.kind === 'instance' && modifiers.override) {
          signature = `override ${signature}`
        }
        if (modifiers.kind === 'instance' && modifiers.virtual) {
          signature = `abstract ${signature}`
        }
        if (modifiers.doNotStrip) {
          signature = `
@DoNotStrip
@Keep
${signature}
`.trim()
        }

        if (body == null) {
          return signature
        } else {
          return `
${signature} {
  ${indent(body, '  ')}
}
          `.trim()
        }
      }
      default:
        throw new Error(`Language ${language} is not yet supported for methods!`)
    }
  }

  getExtraFiles(): SourceFile[] {
    const returnTypeExtraFiles = this.returnType.getExtraFiles()
    const paramsExtraFiles = this.parameters.flatMap((p) => p.getExtraFiles())
    return [...returnTypeExtraFiles, ...paramsExtraFiles]
  }

  getRequiredImports(language: Language): SourceImport[] {
    const returnTypeFiles = this.returnType.getRequiredImports(language)
    const paramsImports = this.parameters.flatMap((p) =>
      p.getRequiredImports(language)
    )
    return [...returnTypeFiles, ...paramsImports]
  }
}
