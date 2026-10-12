import type { Language } from '../../getPlatformSpecs.js'
import { escapeCppName } from '../helpers.js'
import { type SourceFile, type SourceImport } from '../SourceFile.js'
import type { GetCodeOptions, NamedType, Type, TypeKind } from './Type.js'

export interface GetCallbackCodeOptions extends GetCodeOptions {
  includeNameInfo?: boolean
}

export class CallbackType implements Type {
  readonly returnType: Type
  readonly parameters: NamedType[]

  constructor(returnType: Type, parameters: NamedType[]) {
    this.returnType = returnType
    this.parameters = parameters
  }

  get specializationName(): string {
    return (
      'Callback_' +
      [this.returnType, ...this.parameters]
        .map((p) =>
          escapeCppName(p.getCode('c++', { context: 'type-argument' }))
        )
        .join('_')
    )
  }

  get jsName(): string {
    const paramsJs = this.parameters
      .map((p) => `${p.name}: ${p.kind}`)
      .join(', ')
    const returnType = this.returnType.getCode('c++', { context: 'return' })
    return `(${paramsJs}) => ${returnType}`
  }

  get kind(): TypeKind {
    return 'callback'
  }
  get isEquatable(): boolean {
    return false
  }

  getCode(language: Language, options: GetCallbackCodeOptions): string {
    const includeNameInfo = options.includeNameInfo ?? true
    const isInline =
      !options.isNestedCallbackType &&
      (options.context === 'parameter' || options.context === 'parameter-type')
    switch (language) {
      case 'c++': {
        const params = this.parameters
          .map((p) => {
            const code = p.getCode('c++', {
              ...options,
              context: 'parameter',
              isNestedCallbackType: true,
            })
            if (includeNameInfo) return `${code} /* ${p.name} */`
            else return code
          })
          .join(', ')
        const returnType = this.returnType.getCode(language, {
          ...options,
          context: 'return',
        })
        const name = isInline ? 'InlineCallback' : 'Callback'
        const type = `${name}<${returnType}(${params})>`
        return options.context === 'parameter' ? `const ${type}&` : type
      }
      case 'swift': {
        const params = this.parameters
          .map((p) => {
            const code = p.getCode(language, {
              ...options,
              context: 'type-argument',
              isNestedCallbackType: true,
            })
            if (includeNameInfo) return `/* ${p.escapedName} */ ${code}`
            else return code
          })
          .join(', ')
        const returnType = this.returnType.getCode(language, {
          ...options,
          context: 'type-argument',
        })
        return `any Callback<(${params}), ${returnType}>`
      }
      case 'kotlin': {
        const params = this.parameters
          .map((p) => {
            const code = p.getCode(language, {
              ...options,
              context: 'parameter',
              isNestedCallbackType: true,
            })
            if (includeNameInfo) return `${p.escapedName}: ${code}`
            else return code
          })
          .join(', ')
        const returnType = this.returnType.getCode(language, {
          ...options,
          context: 'return',
        })
        return `(${params}) -> ${returnType}`
      }
      default:
        throw new Error(
          `Language ${language} is not yet supported for CallbackType!`
        )
    }
  }
  getExtraFiles(): SourceFile[] {
    return [
      ...this.returnType.getExtraFiles(),
      ...this.parameters.flatMap((p) => p.getExtraFiles()),
    ]
  }
  getRequiredImports(language: Language): SourceImport[] {
    const imports: SourceImport[] = [
      ...this.returnType.getRequiredImports(language),
      ...this.parameters.flatMap((p) => p.getRequiredImports(language)),
    ]
    switch (language) {
      case 'c++':
        imports.push({
          language,
          declaration: { name: 'NitroModulesCxx/Callback.hpp', space: 'system' },
        })
        imports.push({
          language,
          declaration: { name: 'NitroModulesCxx/InlineCallback.hpp', space: 'system' },
        })
        imports.push({
          language,
          declaration: { name: 'functional', space: 'system' },
        })
        break
      case 'swift':
        imports.push({
          language,
          name: 'NitroModulesAppleSwift',
          access: 'public',
        })
        break
    }
    return imports
  }
}
