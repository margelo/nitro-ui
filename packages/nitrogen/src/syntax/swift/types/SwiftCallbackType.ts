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
import { SwiftResultType } from './SwiftResultType.js'
import { SwiftVoidType } from './SwiftVoidType.js'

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
        .map((t) =>
          escapeCppName(t.getCode('c++', { context: 'type-argument' }))
        )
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
    options: GetCallbackCodeOptions
  ): string {
    switch (language) {
      case 'c++': {
        const parameters = this.parameters.map((p) =>
          p.getCode('c++', {
            ...options,
            context: 'parameter',
            isNestedCallbackType: true,
          })
        )
        const returnType = this.returnType.getCode('c++', {
          ...options,
          context: 'return',
        })
        const type = `Callback<${returnType}(${parameters.join(', ')})>`
        return options.context === 'parameter' ? `const ${type}&` : type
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
      ...this.syncResult.requiredCppHelpers,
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
            language: language,
            declaration: { name: 'NitroModulesCxx/Callback.hpp', space: 'system' },
          }
        )
        break
      case 'swift':
        imports.push({
          language: language,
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
  get syncResult(): SwiftResultType {
    if (this.needsResultPointer) {
      return new SwiftResultType(new SwiftVoidType())
    }
    return new SwiftResultType(this.returnType)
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
    const callbackType = this.getCode('c++', { context: 'value' })
    const callbackAliasCode = `
using ${alias} = ${callbackType};
`.trim()
    const helpers: CppHelper[] = [
      {
        header: {
          code: callbackAliasCode,
          requiredImports: this.getRequiredImports('c++', 'declaration'),
        },
      },
    ]

    const returnType = this.returnType.getCode('c++', { context: 'return' })
    const parameters = this.parameters.map((p) => {
      const type = p.getCode('c++', {
        context: 'parameter',
        isNestedCallbackType: true,
      })
      return `${type} ${p.escapedName}`
    })
    const adapterParameters = this.parameters.map((p, i) => {
      if (p.canImportFromCpp) return parameters[i]!
      return `const void* NON_NULL ${p.escapedName}`
    })
    // Swift storage and its exported C++ wrapper have different layouts.
    const argumentsCpp = this.parameters.map((p) => {
      if (p.canImportFromCpp) return p.escapedName
      const type = p.getCode('c++', { context: 'type-argument' })
      return `NitroModulesAppleSwift::copySwiftValue<${type}>(${p.escapedName})`
    })
    const callParameters = [`const ${alias}& callback`, ...adapterParameters]
    const invocation = `callback.callSync(${argumentsCpp.join(', ')})`
    const imports = this.getRequiredImports('c++', 'implementation')
    // TODO: Replace this callSync Result bridge with SWIFT_THROWS once
    // https://github.com/swiftlang/swift/pull/92569 and its dependencies are
    // merged, available in our minimum Swift toolchain, and support our reference
    // and aggregate callback signatures. Native Swift callbacks still need the
    // reverse error bridge below.
    const syncResultType = this.syncResult.getCode('c++', { context: 'return' })
    const syncParameters = [...callParameters]
    if (this.needsResultPointer) syncParameters.push('void* NON_NULL result')
    const syncSignature = `${syncResultType} callSync_${alias}(${syncParameters.join(', ')}) noexcept`
    const isVoid = this.returnType.kind === 'void'
    let swiftToCppSyncBody: string
    if (isVoid) {
      swiftToCppSyncBody = `
${invocation};
return ${syncResultType}::withValue();
`.trim()
    } else {
      if (this.needsResultPointer) {
        swiftToCppSyncBody = `
NitroModulesAppleSwift::initializeSwiftValue(result, ${invocation});
return ${syncResultType}::withValue();
`.trim()
      } else {
        swiftToCppSyncBody = `
return ${syncResultType}::withValue(${invocation});
`.trim()
      }
    }
    const swiftToCppSyncDeclarationCode = `
${syncSignature};
`.trim()
    const swiftToCppSyncImplementationCode = `
${syncSignature} {
  try {
    ${indent(swiftToCppSyncBody, '    ')}
  } catch (...) {
    return ${syncResultType}::withError(std::current_exception());
  }
}
`.trim()
    helpers.push({
      header: { code: swiftToCppSyncDeclarationCode, requiredImports: [] },
      implementation: {
        code: swiftToCppSyncImplementationCode,
        requiredImports: imports,
      },
    })
    if (this.needsAdapter) {
      const asyncSignature = `Promise<${returnType}> callAsync_${alias}(${callParameters.join(', ')})`
      const forgetSignature = `void callAndForget_${alias}(${callParameters.join(', ')})`
      const swiftToCppAsyncDeclarationCode = `
${asyncSignature};
`.trim()
      const swiftToCppAsyncImplementationCode = `
${asyncSignature} {
  return callback.callAsync(${argumentsCpp.join(', ')});
}
`.trim()
      const swiftToCppForgetDeclarationCode = `
${forgetSignature};
`.trim()
      const swiftToCppForgetImplementationCode = `
${forgetSignature} {
  callback.callAndForget(${argumentsCpp.join(', ')});
}
`.trim()
      helpers.push(
        {
          header: { code: swiftToCppAsyncDeclarationCode, requiredImports: [] },
          implementation: {
            code: swiftToCppAsyncImplementationCode,
            requiredImports: imports,
          },
        },
        {
          header: {
            code: swiftToCppForgetDeclarationCode,
            requiredImports: [],
          },
          implementation: {
            code: swiftToCppForgetImplementationCode,
            requiredImports: imports,
          },
        }
      )
    }

    const closureParameters = [...adapterParameters]
    const closureArguments = this.parameters.map((p) => p.escapedName)
    if (this.needsResultPointer) {
      closureParameters.unshift('void* NON_NULL')
      closureArguments.unshift('result')
    }
    let closureInvocation = `closure(${closureArguments.join(', ')})`
    if (this.needsResultPointer) {
      closureInvocation = `
withSwiftResult<${returnType}>([&](void* result) {
  return ${closureInvocation};
})
`.trim()
    }
    let resultType: string
    if (this.needsResultPointer) {
      resultType = `Result<${returnType}>`
    } else {
      resultType = syncResultType
    }
    const pointerParameters = this.parameters.filter((p) => !p.canImportFromCpp)
    const needsParameterPointers = pointerParameters.length > 0
    let resultAccess: string
    let cppToSwiftBody: string
    if (needsParameterPointers) {
      resultAccess = '__result->'
      cppToSwiftBody = `
__result.emplace(${closureInvocation});
`.trim()
      for (const p of pointerParameters.toReversed()) {
        // Keep exceptions inside the borrowed Swift pointer scopes until they return.
        cppToSwiftBody = `
NitroModulesAppleSwift::withSwiftValue(${p.escapedName}, [&](const void* ${p.escapedName}) {
  try {
    ${indent(cppToSwiftBody, '    ')}
  } catch (...) {
    __result.emplace(${resultType}::withError(std::current_exception()));
  }
});
`.trim()
      }
      cppToSwiftBody = `
std::optional<${resultType}> __result;
${cppToSwiftBody}
`.trim()
    } else {
      resultAccess = '__result.'
      cppToSwiftBody = `
auto __result = ${closureInvocation};
`.trim()
    }
    cppToSwiftBody = `
${cppToSwiftBody}
if (${resultAccess}hasError()) [[unlikely]] {
  std::rethrow_exception(${resultAccess}error());
}
`.trim()
    if (!isVoid) {
      cppToSwiftBody = `
${cppToSwiftBody}
return std::move(${resultAccess}value());
`.trim()
    }
    const signature = `${alias} create_${alias}(std::function<${syncResultType}(${closureParameters.join(', ')})> closure)`
    const cppToSwiftDeclarationCode = `
${signature};
`.trim()
    const cppToSwiftImplementationCode = `
${signature} {
  return ${alias}::make([closure = std::move(closure)](${parameters.join(', ')}) -> ${returnType} {
    ${indent(cppToSwiftBody, '    ')}
  });
}
`.trim()
    const cppToSwiftImports = [...imports]
    if (needsParameterPointers) {
      cppToSwiftImports.push({
        language: 'c++',
        declaration: { name: 'optional', space: 'system' },
      })
    }
    if (this.needsResultPointer) {
      cppToSwiftImports.push({
        language: 'c++',
        declaration: {
          name: 'NitroModulesSwiftBridge/SwiftResult.hpp',
          space: 'system',
        },
      })
    }
    helpers.push({
      header: { code: cppToSwiftDeclarationCode, requiredImports: [] },
      implementation: {
        code: cppToSwiftImplementationCode,
        requiredImports: cppToSwiftImports,
      },
    })
    return helpers
  }
}
