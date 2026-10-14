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
import type { SwiftResultType } from './SwiftResultType.js'
import { SwiftBorrowedPointerType } from './SwiftBorrowedPointerType.js'
import { SwiftOutPointerType } from './SwiftOutPointerType.js'
import { SwiftPointerType } from './SwiftPointerType.js'
import {
  createCppToSwiftCall,
  getSwiftBridgeParameters,
  getSwiftResultType,
  SWIFT_RESULT_STORAGE,
  type SwiftBridgeParameter,
} from '../SwiftMethodHelpers.js'

function getCppParameterDeclaration({
  name,
  type,
}: SwiftBridgeParameter): string {
  const cppType = type.getCode('c++', {
    context: 'parameter',
    isNestedCallbackType: true,
  })
  return `${cppType} ${name}`
}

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
    return getSwiftResultType(this.adapterReturnType)
  }

  /** How the adapters pass parameters; Swift borrows those it cannot import. */
  get adapterParameters(): SwiftBridgeParameter[] {
    return this.parameters.map((parameter) => {
      let type: SwiftType
      if (parameter.canImportFromCpp) {
        type = parameter.type
      } else {
        type = new SwiftBorrowedPointerType(parameter.type)
      }
      return { name: parameter.escapedName, type: type }
    })
  }
  /** How the adapters return results; Swift provides storage for those it cannot import. */
  get adapterReturnType(): SwiftType {
    if (this.returnType.canImportFromCpp) return this.returnType
    return new SwiftOutPointerType(this.returnType)
  }
  get needsAdapter(): boolean {
    const adapterTypes = [
      this.adapterReturnType,
      ...this.adapterParameters.map((parameter) => parameter.type),
    ]
    return adapterTypes.some((type) => type instanceof SwiftPointerType)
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
    const adapterReturnType = this.adapterReturnType
    const adapterParameters = this.adapterParameters
    const parameters = this.parameters.map((p) => {
      const type = p.getCode('c++', {
        context: 'parameter',
        isNestedCallbackType: true,
      })
      return `${type} ${p.escapedName}`
    })
    const adapterParameterDeclarations = adapterParameters.map(
      getCppParameterDeclaration
    )
    const bridgeParameterDeclarations = getSwiftBridgeParameters(
      adapterParameters,
      adapterReturnType
    ).map(getCppParameterDeclaration)
    const argumentsCpp = adapterParameters.map(({ name, type }) => {
      if (type instanceof SwiftBorrowedPointerType) return type.load('c++', name)
      return name
    })
    const callParameters = [
      `const ${alias}& callback`,
      ...adapterParameterDeclarations,
    ]
    const invocation = `callback.callSync(${argumentsCpp.join(', ')})`
    const imports = this.getRequiredImports('c++', 'implementation')
    // TODO: Replace this callSync Result bridge with SWIFT_THROWS once
    // https://github.com/swiftlang/swift/pull/92569 and its dependencies are
    // merged, available in our minimum Swift toolchain, and support our reference
    // and aggregate callback signatures. Native Swift callbacks still need the
    // reverse error bridge below.
    const syncResultType = this.syncResult.getCode('c++', { context: 'return' })
    const syncParameters = [
      `const ${alias}& callback`,
      ...bridgeParameterDeclarations,
    ]
    const syncSignature = `${syncResultType} callSync_${alias}(${syncParameters.join(', ')}) noexcept`
    const isVoid = this.returnType.kind === 'void'
    let swiftToCppSyncBody: string
    if (isVoid) {
      swiftToCppSyncBody = `
${invocation};
return ${syncResultType}::withValue();
`.trim()
    } else if (adapterReturnType instanceof SwiftOutPointerType) {
      const initializeCode = adapterReturnType.initialize(
        'c++',
        SWIFT_RESULT_STORAGE,
        invocation
      )
      swiftToCppSyncBody = `
${initializeCode};
return ${syncResultType}::withValue();
`.trim()
    } else {
      swiftToCppSyncBody = `
return ${syncResultType}::withValue(${invocation});
`.trim()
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

    const cppToSwiftBody = createCppToSwiftCall({
      parameters: adapterParameters,
      returnType: adapterReturnType,
      returnsVoid: isVoid,
      getCppInvocation: (args) => `closure(${args.join(', ')})`,
    })
    const signature = `${alias} create_${alias}(std::function<${syncResultType}(${bridgeParameterDeclarations.join(', ')})> closure)`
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
    if (this.needsAdapter) {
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
