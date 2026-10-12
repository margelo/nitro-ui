import { indent } from '../../../utils.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { escapeCppName } from '../../helpers.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import {
  CallbackType,
  type GetCallbackCodeOptions,
} from '../../types/CallbackType.js'
import { PromiseType } from '../../types/PromiseType.js'
import { createSwiftCallbackBridge } from '../SwiftCallback.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { SwiftType } from './SwiftType.js'
import { SwiftNamedType } from './SwiftNamedType.js'
import { SwiftPromiseType } from './SwiftPromiseType.js'

export class SwiftCallbackType extends CallbackType implements SwiftType {
  override readonly returnType: SwiftType
  override readonly parameters: SwiftNamedType[]
  readonly asyncResult: SwiftPromiseType

  constructor(readonly type: CallbackType) {
    const asyncResult = new SwiftPromiseType(new PromiseType(type.returnType))
    const returnType = asyncResult.resultingType
    const parameters = type.parameters.map(
      (p, index) => new SwiftNamedType(`param${index}`, wrapSwiftType(p))
    )
    super(returnType, parameters)
    this.returnType = returnType
    this.parameters = parameters
    this.asyncResult = asyncResult
  }

  override get specializationName(): string {
    return (
      'Callback_' +
      [this.returnType, ...this.parameters]
        .map((t) => escapeCppName(t.getCode('c++')))
        .join('_')
    )
  }
  get canExportToCpp(): boolean {
    return true
  }
  get isReferenceType(): boolean {
    return false
  }

  readonly canImportFromCpp = true

  get requiresExplicitSwiftTarget(): boolean {
    return (
      this.returnType.requiresExplicitSwiftTarget ||
      this.parameters.some((p) => p.requiresExplicitSwiftTarget)
    )
  }
  get needsSwiftConversion(): boolean {
    return true
  }
  toSwift(value: string): string {
    return value
  }
  fromSwift(value: string): string {
    return `${value}.toCpp()`
  }

  override getCode(
    language: Language,
    options?: GetCallbackCodeOptions
  ): string {
    switch (language) {
      case 'c++': {
        const parameters = this.parameters.map((p) => {
          const cppParameterType = p.getCode('c++', options)
          if (p.canBePassedByReference) return `const ${cppParameterType}&`
          return cppParameterType
        })
        return `Callback<${this.returnType.getCode('c++')}(${parameters.join(', ')})>`
      }
      case 'swift':
        return `${NitroConfig.current.getSwiftBridgeNamespace('swift')}.${this.specializationName}`
      default:
        return super.getCode(language, options)
    }
  }

  override getExtraFiles(): SourceFile[] {
    return [
      ...this.parameters.flatMap((p) => p.getExtraFiles()),
      ...this.asyncResult.getExtraFiles(),
      ...createSwiftCallbackBridge(this),
    ]
  }

  get requiredCppHelpers(): CppHelper[] {
    return [
      ...this.parameters.flatMap((p) => p.requiredCppHelpers),
      ...this.asyncResult.requiredCppHelpers,
      ...this.createCppHelpers(),
    ]
  }

  override getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    const imports: SourceImport[] = []
    switch (language) {
      case 'c++':
        imports.push(
          ...this.returnType.getRequiredImports(language, context),
          ...this.parameters.flatMap((p) =>
            p.getRequiredImports(language, context)
          ),
          {
            language,
            declaration: { name: 'NitroModulesCxx/Callback.hpp', space: 'system' },
          }
        )
        break
      case 'swift':
        imports.push({
          language,
          name: `${NitroConfig.current.getIosModuleName()}AppleCxx`,
          access: 'public',
        })
        break
      case 'kotlin':
        imports.push(...super.getRequiredImports(language))
        break
    }
    return imports
  }
  get needsResultPointer(): boolean {
    return !this.returnType.canImportFromCpp
  }
  get needsAdapter(): boolean {
    return (
      this.needsResultPointer ||
      this.parameters.some((p) => !p.canImportFromCpp)
    )
  }

  private createCppHelpers(): CppHelper[] {
    const alias = this.specializationName
    const helpers: CppHelper[] = [
      {
        header: {
          code: `using ${alias} = ${this.getCode('c++')};`,
          requiredImports: this.getRequiredImports('c++', 'declaration'),
        },
      },
    ]
    if (!this.needsAdapter) return helpers

    const returnType = this.returnType.getCode('c++')
    const parameters = this.parameters.map((p) => {
      const type = p.getCode('c++')
      return `${p.canBePassedByReference ? `const ${type}&` : type} ${p.escapedName}`
    })
    const adapterParameters = this.parameters.map((p, i) =>
      p.canImportFromCpp
        ? parameters[i]!
        : `const void* NON_NULL ${p.escapedName}`
    )
    // Swift storage and its exported C++ wrapper have different layouts.
    const argumentsCpp = this.parameters.map((p) =>
      p.canImportFromCpp
        ? p.escapedName
        : `NitroModulesAppleSwift::copySwiftValue<${p.getCode('c++')}>(${p.escapedName})`
    )
    const callParameters = [`const ${alias}& callback`, ...adapterParameters]
    const invocation = `callback.callSync(${argumentsCpp.join(', ')})`
    const imports = this.getRequiredImports('c++', 'implementation')
    let syncSignature: string
    let syncBody: string
    if (this.needsResultPointer) {
      syncSignature = `void callSync_${alias}(${[...callParameters, 'void* NON_NULL result'].join(', ')})`
      syncBody = `NitroModulesAppleSwift::initializeSwiftValue(result, ${invocation});`
    } else {
      syncSignature = `${returnType} callSync_${alias}(${callParameters.join(', ')})`
      syncBody = `return ${invocation};`
    }
    const asyncSignature = `Promise<${returnType}> callAsync_${alias}(${callParameters.join(', ')})`
    const forgetSignature = `void callAndForget_${alias}(${callParameters.join(', ')})`
    helpers.push(
      {
        header: { code: `${syncSignature};`, requiredImports: [] },
        implementation: {
          code: `${syncSignature} {\n  ${syncBody}\n}`,
          requiredImports: imports,
        },
      },
      {
        header: { code: `${asyncSignature};`, requiredImports: [] },
        implementation: {
          code: `${asyncSignature} {\n  return callback.callAsync(${argumentsCpp.join(', ')});\n}`,
          requiredImports: imports,
        },
      },
      {
        header: { code: `${forgetSignature};`, requiredImports: [] },
        implementation: {
          code: `${forgetSignature} {\n  callback.callAndForget(${argumentsCpp.join(', ')});\n}`,
          requiredImports: imports,
        },
      }
    )

    const closureParameters = this.needsResultPointer
      ? ['void* NON_NULL', ...adapterParameters]
      : adapterParameters
    const closureArguments = this.needsResultPointer
      ? ['result', ...this.parameters.map((p) => p.escapedName)]
      : this.parameters.map((p) => p.escapedName)
    const closureReturnType = this.needsResultPointer ? 'void' : returnType
    const closureInvocation = `closure(${closureArguments.join(', ')})`
    const isVoid = this.returnType.kind === 'void'
    let body =
      !isVoid && !this.needsResultPointer
        ? `result.emplace(${closureInvocation});`
        : `${closureInvocation};`
    for (const p of this.parameters.toReversed()) {
      if (p.canImportFromCpp) continue
      body = `NitroModulesAppleSwift::withSwiftValue(${p.escapedName}, [&](const void* ${p.escapedName}) {\n  ${indent(body, '  ')}\n});`
    }
    if (this.needsResultPointer) {
      body = `return NitroModulesAppleSwift::makeSwiftValue<${returnType}>([&](void* result) {\n  ${indent(body, '  ')}\n});`
    } else if (!isVoid) {
      body = `std::optional<${returnType}> result;\n${body}\nreturn std::move(result).value();`
    }
    const signature = `${alias} create_${alias}(std::function<${closureReturnType}(${closureParameters.join(', ')})> closure)`
    helpers.push({
      header: { code: `${signature};`, requiredImports: [] },
      implementation: {
        code: `${signature} {
  return ${alias}::make([closure = std::move(closure)](${parameters.join(', ')}) -> ${returnType} {
    ${indent(body, '    ')}
  });
}`,
        requiredImports: [
          ...imports,
          {
            language: 'c++',
            declaration: { name: 'optional', space: 'system' },
          },
        ],
      },
    })
    return helpers
  }
}
