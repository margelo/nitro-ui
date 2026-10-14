import {
  Callable,
  type CallableArguments,
  type CallableModifiers,
} from '../Callable.js'
import type { Method } from '../Method.js'
import type { StaticMethod } from '../StaticMethod.js'
import { Parameter } from '../Parameter.js'
import type { SourceImport } from '../SourceFile.js'
import { addKnownType } from '../createType.js'
import { indent } from '../../utils.js'
import { getSwiftConverter } from './SwiftConverter.js'
import { getSwiftImports } from './getSwiftImports.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { SwiftResultType } from './types/SwiftResultType.js'
import { SwiftUnsafeVoidPointerType } from './types/SwiftUnsafeVoidPointerType.js'
import { SwiftVoidType } from './types/SwiftVoidType.js'
import type { SwiftType } from './types/SwiftType.js'

export interface SwiftArgument {
  name: string
  code: string
}

interface SwiftCallableParameter {
  native: Parameter
  swift: Parameter
  type: SwiftType
}

/** A C++ callable with Swift types, bridging to an exported Swift endpoint. */
export abstract class SwiftCallable extends Callable {
  override readonly returnType: SwiftType
  protected readonly nativeCallable: Method | StaticMethod
  protected readonly isThrowing: boolean
  private readonly swiftParameters: SwiftCallableParameter[]
  private readonly returnsRetainedObject: boolean
  private readonly needsResultPointer: boolean
  private readonly needsParameterPointers: boolean
  private readonly wrapsResult: boolean
  private readonly resultType: SwiftResultType

  constructor(nativeCallable: Method | StaticMethod, isThrowing: boolean) {
    const returnType = wrapSwiftType(nativeCallable.returnType)
    const parameters = nativeCallable.parameters.map((parameter) => {
      const swiftType = wrapSwiftType(parameter.type)
      return {
        native: parameter,
        swift: new Parameter(parameter.name, swiftType),
        type: swiftType,
      }
    })
    super(
      `${nativeCallable.name}_Swift`,
      returnType,
      parameters.map((parameter) => parameter.swift),
      { language: 'c++' }
    )
    this.nativeCallable = nativeCallable
    this.returnType = returnType
    this.swiftParameters = parameters
    this.isThrowing = isThrowing
    // A throwing class result crosses the boundary as an owned opaque pointer.
    this.returnsRetainedObject = isThrowing && returnType.isReferenceType
    // Swift cannot import Result<T> while a Swift-native T is incomplete.
    // Return Result<void> alongside its value buffer; Core constructs Result<T>.
    this.needsResultPointer =
      !returnType.canExportToCpp ||
      (isThrowing &&
        !returnType.canImportFromCpp &&
        !this.returnsRetainedObject)
    this.needsParameterPointers = parameters.some(
      (parameter) => !parameter.type.canExportToCpp
    )
    this.wrapsResult =
      isThrowing || this.needsResultPointer || this.needsParameterPointers
    let wrappedResultType: SwiftType
    if (this.returnsRetainedObject) {
      wrappedResultType = new SwiftUnsafeVoidPointerType()
    } else if (this.needsResultPointer) {
      wrappedResultType = new SwiftVoidType()
    } else {
      wrappedResultType = returnType
    }
    this.resultType = new SwiftResultType(wrappedResultType)
    if (this.wrapsResult) {
      addKnownType(
        `swift-result:${this.resultType.getCode('c++', { context: 'value' })}`,
        this.resultType,
        'swift'
      )
    }
  }

  protected abstract createCallable(
    ...args: CallableArguments
  ): Method | StaticMethod
  protected abstract getCppInvocation(args: string[]): string
  protected abstract getSwiftInvocation(args: SwiftArgument[]): string

  protected getNativeModifiers(): CallableModifiers {
    return {}
  }

  /** The public C++ signature forwards through conversions to this Swift signature. */
  createNativeForwarder(): Method | StaticMethod {
    const nativeCallable = this.nativeCallable
    const cppConvertedArguments = nativeCallable.parameters.map(
      (parameter) =>
        `${getSwiftConverter(parameter.type, 'parameter-type')}::toSwift(${parameter.type.escapedName})`
    )
    const cppForwardCall = `${this.name}(${cppConvertedArguments.join(', ')})`
    let cppForwardBody: string
    if (nativeCallable.returnType.kind === 'void') {
      cppForwardBody = `
${cppForwardCall};
`.trim()
    } else {
      cppForwardBody = `
auto __result = ${cppForwardCall};
return ${getSwiftConverter(nativeCallable.returnType)}::fromSwift(__result);
`.trim()
    }
    // Non-throwing Swift accessors can still require throwing C++ conversions.
    return this.createCallable(
      nativeCallable.name,
      nativeCallable.returnType,
      nativeCallable.parameters,
      {
        language: 'c++',
        body: cppForwardBody,
        modifiers: this.getNativeModifiers(),
      }
    )
  }

  override get body(): string {
    const parameters = this.swiftParameters
    const swiftResultType = this.returnType
    const resultType = this.resultType
    const needsResultPointer = this.needsResultPointer
    const needsParameterPointers = this.needsParameterPointers
    const returnsRetainedObject = this.returnsRetainedObject
    const wrapsResult = this.wrapsResult
    const returnsVoid = this.nativeCallable.returnType.kind === 'void'
    const cppArguments = parameters.map((parameter) => {
      if (!parameter.type.canExportToCpp) {
        return `__${parameter.native.type.escapedName}Pointer`
      }
      return parameter.native.type.escapedName
    })
    if (needsResultPointer) cppArguments.push('__outResult')
    let cppSwiftInvocation = this.getCppInvocation(cppArguments)
    if (needsResultPointer) {
      cppSwiftInvocation = `
withSwiftResult<${swiftResultType.getCode('c++', { context: 'type-argument' })}>([&](void* __outResult) {
  return ${cppSwiftInvocation};
})
`.trim()
    }
    let cppMethodBody: string
    const cppResultAccess = needsParameterPointers ? '__result->' : '__result.'
    if (needsParameterPointers) {
      let cppResultType: string
      if (returnsRetainedObject) {
        cppResultType = resultType.getCode('c++', { context: 'value' })
      } else {
        cppResultType = `Result<${swiftResultType.getCode('c++', { context: 'type-argument' })}>`
      }
      let cppBorrowedInvocation = `
__result.emplace(${cppSwiftInvocation});
`.trim()
      for (const parameter of [...parameters].reverse()) {
        if (!parameter.type.canExportToCpp) {
          // Do not unwind C++ exceptions through Swift's borrowed pointer scopes.
          cppBorrowedInvocation = `
NitroModulesAppleSwift::withSwiftValue(${parameter.native.type.escapedName}, [&](const void* __${parameter.native.type.escapedName}Pointer) {
  try {
    ${indent(cppBorrowedInvocation, '    ')}
  } catch (...) {
    __result.emplace(${cppResultType}::withError(std::current_exception()));
  }
});
`.trim()
        }
      }
      cppMethodBody = `
std::optional<${cppResultType}> __result;
${cppBorrowedInvocation}
`.trim()
    } else if (wrapsResult) {
      cppMethodBody = `
auto __result = ${cppSwiftInvocation};
`.trim()
    } else {
      cppMethodBody = `
return ${cppSwiftInvocation};
`.trim()
    }
    if (wrapsResult) {
      cppMethodBody = `
${cppMethodBody}
if (${cppResultAccess}hasError()) [[unlikely]] {
  std::rethrow_exception(${cppResultAccess}error());
}
`.trim()
      if (returnsRetainedObject) {
        cppMethodBody = `
${cppMethodBody}
return ${swiftResultType.getCode('c++', { context: 'value' })}::fromUnsafe(${cppResultAccess}value());
`.trim()
      } else if (!returnsVoid) {
        cppMethodBody = `
${cppMethodBody}
return std::move(${cppResultAccess}value());
`.trim()
      }
    }
    return cppMethodBody
  }

  /** The exported Swift ABI uses pointers and Result where Swift requires them. */
  createSwiftEndpoint(): Method | StaticMethod {
    const parameters = this.swiftParameters
    const swiftResultType = this.returnType
    const needsResultPointer = this.needsResultPointer
    const returnsRetainedObject = this.returnsRetainedObject
    const wrapsResult = this.wrapsResult
    const returnsVoid = this.nativeCallable.returnType.kind === 'void'
    const isThrowing = this.isThrowing
    const cppResultAlias = this.resultType.specializationName
    const exportedParameters = parameters.map((parameter) => {
      if (!parameter.type.canExportToCpp) {
        return new Parameter(
          parameter.native.name,
          new SwiftUnsafeVoidPointerType(false)
        )
      }
      return parameter.swift
    })
    if (needsResultPointer) {
      exportedParameters.push(
        new Parameter('__outResult', new SwiftUnsafeVoidPointerType(), {
          generated: true,
        })
      )
    }
    const swiftArguments = parameters.map((parameter) => {
      let swiftArgument = parameter.native.type.escapedName
      if (!parameter.type.canExportToCpp) {
        swiftArgument = `${swiftArgument}.load(as: ${parameter.type.getCode('swift', { context: 'type-argument' })}.self)`
      }
      return {
        name: parameter.native.name,
        code: parameter.type.toSwift(swiftArgument),
      }
    })
    const swiftInvocation = this.getSwiftInvocation(swiftArguments)
    let swiftMethodBody = swiftInvocation
    if (!returnsVoid) {
      let swiftConvertedResult = swiftResultType.fromSwift('value')
      if (returnsRetainedObject) swiftConvertedResult += '.toUnsafe()'
      swiftMethodBody = `
let value = ${swiftInvocation}
`.trim()
      if (needsResultPointer) {
        swiftMethodBody = `
${swiftMethodBody}
__outResult.assumingMemoryBound(to: ${swiftResultType.getCode('swift', { context: 'type-argument' })}.self).initialize(to: ${swiftConvertedResult})
`.trim()
      } else if (wrapsResult) {
        swiftMethodBody = `
${swiftMethodBody}
return bridge.${cppResultAlias}.withValue(${swiftConvertedResult})
`.trim()
      } else {
        swiftMethodBody = `
${swiftMethodBody}
return ${swiftConvertedResult}
`.trim()
      }
    }
    if (wrapsResult) {
      if (returnsVoid || needsResultPointer) {
        swiftMethodBody = `
${swiftMethodBody}
return bridge.${cppResultAlias}.withValue()
`.trim()
      }
    }
    if (isThrowing) {
      const swiftCatchBody = `
return bridge.${cppResultAlias}.withError(error.toCpp())
`.trim()
      swiftMethodBody = `
do {
  ${indent(swiftMethodBody, '  ')}
} catch {
  ${indent(swiftCatchBody, '  ')}
}
`.trim()
    }
    let exportedReturnType: SwiftType
    if (wrapsResult) {
      exportedReturnType = new SwiftResultType(
        this.resultType.payload,
        'bridge'
      )
    } else {
      exportedReturnType = swiftResultType
    }
    return this.createCallable(
      this.nativeCallable.name,
      exportedReturnType,
      exportedParameters,
      {
        language: 'swift',
        body: swiftMethodBody,
        modifiers: {
          access: 'public',
          final: this.kind === 'instance',
          throwing: false,
        },
      }
    )
  }

  getSwiftImports(): SourceImport<'swift'>[] {
    const publicSwiftTypes = this.swiftParameters
      .filter((parameter) => parameter.type.canExportToCpp)
      .map((parameter) => parameter.type)
    if (this.wrapsResult) {
      publicSwiftTypes.push(this.resultType)
    } else {
      publicSwiftTypes.push(this.returnType)
    }
    const swiftParameterTypes = this.swiftParameters.map(
      (parameter) => parameter.type
    )
    return [
      ...getSwiftImports(publicSwiftTypes, 'public'),
      ...getSwiftImports([this.returnType, ...swiftParameterTypes], 'internal'),
    ]
  }

  getRegistration(_cppClassName: string): string[] {
    return []
  }
}
