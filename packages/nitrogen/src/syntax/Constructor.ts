import type { Language } from '../getPlatformSpecs.js'
import type { Parameter } from './Parameter.js'
import type { SourceFile, SourceImport } from './SourceFile.js'
import { StaticMethod } from './StaticMethod.js'
import type { HybridObjectType } from './types/HybridObjectType.js'

export class Constructor {
  readonly parameters: Parameter[]

  constructor(parameters: Parameter[]) {
    this.parameters = parameters
  }

  toStaticMethod(
    returnType: HybridObjectType,
    name: string = 'constructor'
  ): StaticMethod {
    return new StaticMethod(name, returnType, this.parameters, {
      language: 'c++',
    })
  }

  getExtraFiles(): SourceFile[] {
    return this.parameters.flatMap((parameter) => parameter.getExtraFiles())
  }

  getRequiredImports(language: Language): SourceImport[] {
    return this.parameters.flatMap((parameter) =>
      parameter.getRequiredImports(language)
    )
  }
}
