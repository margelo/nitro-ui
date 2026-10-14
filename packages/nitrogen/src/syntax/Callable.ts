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
  /** Swift visibility for generated methods. */
  access?: 'public'
  /** Whether a generated Swift method can be overridden. */
  final?: boolean
  /** Whether a Swift method can throw. Defaults to true for API methods. */
  throwing?: boolean
}

export interface CallableDefinition<
  Modifiers extends CallableModifiers = CallableModifiers,
> {
  language: Language
  body?: MethodBody
  modifiers?: Modifiers
}

export type CallableArguments<
  Modifiers extends CallableModifiers = CallableModifiers,
> =
  | [
      name: string,
      returnType: Type,
      parameters: Parameter[],
      definition?: CallableDefinition<Modifiers>,
    ]
  | [declaration: MethodDeclaration, language: Language]

export abstract class Callable implements CodeNode {
  abstract readonly kind: 'instance' | 'static'
  readonly name: string
  readonly returnType: Type
  readonly parameters: Parameter[]
  private readonly definition: CallableDefinition | undefined

  constructor(...args: CallableArguments) {
    if (args.length === 3 || args.length === 4) {
      const [name, returnType, parameters, definition] = args
      this.name = name
      this.returnType = returnType
      this.parameters = parameters
      this.definition = definition
    } else if (args.length === 2) {
      const [declaration, language] = args
      this.definition = undefined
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
    } else {
      throw new Error('Invalid callable constructor arguments.')
    }
    if (this.definition == null && this.name.startsWith('__')) {
      throw new Error(
        `Method names are not allowed to start with two underscores (__)! (In ${this.jsSignature})`
      )
    }
  }

  abstract getCode(
    language: Language,
    modifiers?: CallableModifiers,
    body?: MethodBody
  ): string

  get body(): MethodBody | undefined {
    return this.definition?.body
  }

  getDeclaration(language: Language): string {
    if (this.definition != null && this.definition.language !== language) {
      throw new Error(`${this.name} has no generated ${language} declaration.`)
    }
    return this.getCode(language, this.definition?.modifiers)
  }

  getDefinition(language: Language, classDefinitionName?: string): string {
    if (this.definition == null || this.definition.language !== language) {
      throw new Error(`${this.name} has no generated ${language} definition.`)
    }
    const body = this.body
    if (body == null) {
      throw new Error(`${this.name} has no generated body.`)
    }
    const modifiers = {
      ...this.definition.modifiers,
      classDefinitionName: classDefinitionName,
    }
    if (language === 'c++' && classDefinitionName != null) {
      return this.getCode(
        language,
        this.getDefinitionModifiers(modifiers),
        body
      )
    }
    return this.getCode(language, modifiers, body)
  }

  protected getDefinitionModifiers(
    modifiers: CallableModifiers
  ): CallableModifiers {
    const definitionModifiers = {
      ...modifiers,
      virtual: false,
      override: false,
    }
    return definitionModifiers
  }

  protected getCallableCode(
    language: Language,
    modifiers: CallableModifiers,
    body: MethodBody | undefined,
    instanceModifiers: { virtual?: boolean; override?: boolean } = {}
  ): string {
    const name = modifiers.name ?? this.name
    const params = this.parameters.map((parameter) =>
      parameter.getCode(language)
    )
    const returnType = this.returnType.getCode(language, { context: 'return' })
    switch (language) {
      case 'c++': {
        let qualifiedName = name
        if (modifiers.classDefinitionName != null) {
          qualifiedName = `${modifiers.classDefinitionName}::${name}`
        }
        let signature = `${returnType} ${qualifiedName}(${params.join(', ')})`
        const isDeclaration = modifiers.classDefinitionName == null
        if (isDeclaration && this.kind === 'static')
          signature = `static ${signature}`
        if (modifiers.inline) signature = `inline ${signature}`
        if (instanceModifiers.virtual) signature = `virtual ${signature}`
        if (modifiers.noexcept) signature = `${signature} noexcept`
        if (instanceModifiers.override) signature = `${signature} override`
        if (instanceModifiers.virtual && body == null && this.body == null)
          signature = `${signature} = 0`
        return this.getCodeWithBody(language, signature, body)
      }
      case 'swift': {
        let throws = ''
        if (modifiers.throwing !== false) throws = ' throws'
        let signature = `func ${name}(${params.join(', ')})${throws} -> ${returnType}`
        if (this.kind === 'static') signature = `static ${signature}`
        if (this.kind === 'instance' && modifiers.final)
          signature = `final ${signature}`
        if (modifiers.access != null)
          signature = `${modifiers.access} ${signature}`
        if (modifiers.inline) {
          signature = `
@inline(__always)
${signature}
`.trim()
        }
        return this.getCodeWithBody(language, signature, body)
      }
      case 'kotlin': {
        let signature = `fun ${name}(${params.join(', ')}): ${returnType}`
        if (modifiers.inline) signature = `inline ${signature}`
        if (instanceModifiers.override) signature = `override ${signature}`
        if (instanceModifiers.virtual) signature = `abstract ${signature}`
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
        throw new Error(
          `Language ${language} is not yet supported for methods!`
        )
    }
  }

  get jsSignature(): string {
    const returnType = this.returnType.kind
    const params = this.parameters.map((p) => `${p.name}: ${p.type.kind}`)
    return `${this.name}(${params.join(', ')}): ${returnType}`
  }

  protected getCodeWithBody(
    language: Language,
    signature: string,
    body?: MethodBody
  ): string {
    if (body != null) {
      return `
${signature} {
  ${indent(body.trim(), '  ')}
}
`.trim()
    }

    switch (language) {
      case 'c++':
        return `${signature};`
      case 'swift':
      case 'kotlin':
        return signature
      default:
        throw new Error(
          `Language ${language} is not yet supported for methods!`
        )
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
