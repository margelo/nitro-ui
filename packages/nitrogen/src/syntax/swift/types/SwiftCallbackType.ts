import { indent } from '../../../utils.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import {
  CallbackType,
  type GetCallbackCodeOptions,
} from '../../types/CallbackType.js'
import { PromiseType } from '../../types/PromiseType.js'
import {
  createSwiftCallbackBridge,
  createSwiftInlineCallbackBridge,
} from '../SwiftCallback.js'
import { getSwiftBridgeImports } from '../getSwiftImports.js'
import { createCppResultUnwrap } from '../SwiftMethodHelpers.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { SwiftType } from './SwiftType.js'
import { SwiftNamedType } from './SwiftNamedType.js'
import { SwiftPromiseType } from './SwiftPromiseType.js'
import { SwiftResultType } from './SwiftResultType.js'

interface CppCallHelperOptions {
  name: string
  callbackAlias: string
  invocation: string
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
    super(returnType, parameters, type.isInline)
    this.returnType = returnType
    this.parameters = parameters
    this.asyncResult = asyncResult
  }

  /** The bridge alias of the borrowed `Inline<...>` parameter. */
  get inlineSpecializationName(): string {
    return `Inline${this.specializationName}`
  }

  toSwift(cppValue: string): string {
    // The C++ Callback conforms to the Swift Callback protocol.
    return cppValue
  }
  fromSwift(swiftValue: string): string {
    return `${swiftValue}.toCpp()`
  }
  get exposedType(): SwiftType {
    return this
  }
  readonly isCppTriviallyCopyable = false

  override getCode(
    language: Language,
    options: GetCallbackCodeOptions
  ): string {
    switch (language) {
      case 'c++':
        // Swift signatures omit the JS parameter names.
        return super.getCode(language, { ...options, includeNameInfo: false })
      case 'swift': {
        if (!this.isBorrowed(options)) {
          return `bridge.${this.specializationName}`
        }
        const type = `bridge.${this.inlineSpecializationName}`
        // Noncopyable parameters must state their ownership.
        return options.context === 'parameter' ? `borrowing ${type}` : type
      }
      default:
        return super.getCode(language, options)
    }
  }

  override getExtraFiles(): SourceFile[] {
    const files = [
      ...this.parameters.flatMap((p) => p.getExtraFiles()),
      ...this.asyncResult.getExtraFiles(),
      ...createSwiftCallbackBridge(this),
    ]
    if (this.isInline) files.push(...createSwiftInlineCallbackBridge(this))
    return files
  }

  get requiredCppHelpers(): CppHelper[] {
    const helpers = [
      ...this.parameters.flatMap((p) => p.requiredCppHelpers),
      ...this.asyncResult.requiredCppHelpers,
      ...this.syncResult.requiredCppHelpers,
      ...this.createCppHelpers(),
    ]
    if (this.isInline) helpers.push(...this.createInlineCppHelpers())
    return helpers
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
        if (this.isInline) {
          imports.push({
            language: language,
            declaration: {
              name: 'NitroModulesCxx/InlineCallback.hpp',
              space: 'system',
            },
          })
        }
        break
      case 'swift':
        imports.push(...getSwiftBridgeImports())
        break
    }
    return imports
  }
  /** The Result of a synchronous call, which carries a thrown error to the caller. */
  get syncResult(): SwiftResultType {
    return new SwiftResultType(this.returnType)
  }

  /** The C++ parameter declarations of the callback's arguments. */
  private get cppParameters(): string[] {
    return this.parameters.map((p) => {
      const type = p.getCode('c++', { context: 'parameter' })
      return `${type} ${p.escapedName}`
    })
  }
  private get cppArguments(): string[] {
    return this.parameters.map((p) => p.escapedName)
  }

  private createCppHelpers(): CppHelper[] {
    const alias = this.specializationName
    const callbackType = this.getCode('c++', { context: 'value' })
    const callbackAliasCode = `
using ${alias} = ${callbackType};
`.trim()
    const returnType = this.returnType.getCode('c++', { context: 'return' })
    const asyncResultType = this.asyncResult.getCode('c++', { context: 'return' })
    const cppParameters = this.cppParameters
    const cppArguments = this.cppArguments
    const callParameters = [`const ${alias}& callback`, ...cppParameters]
    const imports = this.getRequiredImports('c++', 'implementation')
    const syncResultType = this.syncResult.getCode('c++', { context: 'return' })
    const swiftToCppSyncInvocation = `callback.callSync(${cppArguments.join(', ')})`

    // Swift calls callAsync and callAndForget through out-of-line helpers. Calling
    // them on the C++ object makes Swift instantiate the JSIConverter of the
    // callback's Promise, and Swift does not emit the std::function copy
    // constructors that needs (https://github.com/swiftlang/swift/pull/92969).
    const asyncSignature = `${asyncResultType} callAsync_${alias}(${callParameters.join(', ')})`
    const forgetSignature = `void callAndForget_${alias}(${callParameters.join(', ')})`
    const swiftToCppAsyncDeclarationCode = `
${asyncSignature};
`.trim()
    const swiftToCppAsyncImplementationCode = `
${asyncSignature} {
  return callback.callAsync(${cppArguments.join(', ')});
}
`.trim()
    const swiftToCppForgetDeclarationCode = `
${forgetSignature};
`.trim()
    const swiftToCppForgetImplementationCode = `
${forgetSignature} {
  callback.callAndForget(${cppArguments.join(', ')});
}
`.trim()

    const cppToSwiftBody = createCppResultUnwrap({
      cppInvocation: `closure(${cppArguments.join(', ')})`,
      returnsVoid: this.returnType.kind === 'void',
      getCppReturnValue: (result) => `std::move(${result})`,
    })
    const signature = `${alias} create_${alias}(std::function<${syncResultType}(${cppParameters.join(', ')})> closure)`
    const cppToSwiftDeclarationCode = `
${signature};
`.trim()
    const cppToSwiftImplementationCode = `
${signature} {
  return ${alias}::make([closure = std::move(closure)](${cppParameters.join(', ')}) -> ${returnType} {
    ${indent(cppToSwiftBody, '    ')}
  });
}
`.trim()
    return [
      {
        header: {
          code: callbackAliasCode,
          requiredImports: this.getRequiredImports('c++', 'declaration'),
        },
      },
      this.createCppCallHelper({
        name: `callSync_${alias}`,
        callbackAlias: alias,
        invocation: swiftToCppSyncInvocation,
      }),
      {
        header: { code: swiftToCppAsyncDeclarationCode, requiredImports: [] },
        implementation: {
          code: swiftToCppAsyncImplementationCode,
          requiredImports: imports,
        },
      },
      {
        header: { code: swiftToCppForgetDeclarationCode, requiredImports: [] },
        implementation: {
          code: swiftToCppForgetImplementationCode,
          requiredImports: imports,
        },
      },
      {
        header: { code: cppToSwiftDeclarationCode, requiredImports: [] },
        implementation: {
          code: cppToSwiftImplementationCode,
          requiredImports: imports,
        },
      },
    ]
  }
  /** Aliases the borrowed callback and lets Swift call it through a `Result`. */
  private createInlineCppHelpers(): CppHelper[] {
    const alias = this.inlineSpecializationName
    const callbackType = this.getCode('c++', { context: 'parameter-type' })
    const callbackAliasCode = `
using ${alias} = ${callbackType};
`.trim()
    const swiftToCppInlineInvocation = `callback.call(${this.cppArguments.join(', ')})`
    return [
      {
        header: {
          code: callbackAliasCode,
          requiredImports: this.getRequiredImports('c++', 'declaration'),
        },
      },
      this.createCppCallHelper({
        name: `call_${alias}`,
        callbackAlias: alias,
        invocation: swiftToCppInlineInvocation,
      }),
    ]
  }

  /** Swift calls a callback synchronously through a noexcept `Result` bridge. */
  private createCppCallHelper({
    name,
    callbackAlias,
    invocation,
  }: CppCallHelperOptions): CppHelper {
    // TODO: Replace this Result bridge with SWIFT_THROWS once
    // https://github.com/swiftlang/swift/pull/92569 and its dependencies are
    // merged, available in our minimum Swift toolchain, and support our reference
    // and aggregate callback signatures. Native Swift callbacks still need the
    // reverse error bridge in createCppHelpers().
    const syncResultType = this.syncResult.getCode('c++', { context: 'return' })
    const syncParameters = [
      `const ${callbackAlias}& callback`,
      ...this.cppParameters,
    ]
    const syncSignature = `${syncResultType} ${name}(${syncParameters.join(', ')}) noexcept`
    let swiftToCppSyncBody: string
    if (this.returnType.kind === 'void') {
      swiftToCppSyncBody = `
${invocation};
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
    return {
      header: { code: swiftToCppSyncDeclarationCode, requiredImports: [] },
      implementation: {
        code: swiftToCppSyncImplementationCode,
        requiredImports: this.getRequiredImports('c++', 'implementation'),
      },
    }
  }
}
