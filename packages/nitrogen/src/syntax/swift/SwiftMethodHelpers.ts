import type { Method } from '../Method.js'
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

interface SwiftMethodParameter {
  native: Parameter
  swift: Parameter
  type: SwiftType
}

export interface SwiftMethodDefinition {
  method: Method
  body: string
}

export interface SwiftMethodBridge {
  cppMethods: SwiftMethodDefinition[]
  swiftMethod: SwiftMethodDefinition
  swiftImports: SourceImport<'swift'>[]
  cppRegistrations: string[]
}

/** The type adaptations shared by the native and exported Swift signatures. */
export interface SwiftMethodInfo {
  nativeMethod: Method
  returnType: SwiftType
  parameters: SwiftMethodParameter[]
  isThrowing: boolean
  returnsRetainedObject: boolean
  needsResultPointer: boolean
  needsParameterPointers: boolean
  wrapsResult: boolean
  resultType: SwiftResultType
}

export function prepareSwiftMethod(
  nativeMethod: Method,
  isThrowing: boolean
): SwiftMethodInfo {
  const returnType = wrapSwiftType(nativeMethod.returnType)
  const parameters = nativeMethod.parameters.map((parameter) => {
    const swiftType = wrapSwiftType(parameter.type)
    return {
      native: parameter,
      swift: new Parameter(parameter.name, swiftType),
      type: swiftType,
    }
  })
  // A throwing class result crosses the boundary as an owned opaque pointer.
  const returnsRetainedObject = isThrowing && returnType.isReferenceType
  // Swift cannot import Result<T> while a Swift-native T is incomplete.
  // Return Result<void> alongside its value buffer; Core constructs Result<T>.
  const needsResultPointer =
    !returnType.canExportToCpp ||
    (isThrowing && !returnType.canImportFromCpp && !returnsRetainedObject)
  const needsParameterPointers = parameters.some(
    (parameter) => !parameter.type.canExportToCpp
  )
  const wrapsResult = isThrowing || needsResultPointer || needsParameterPointers
  let wrappedResultType: SwiftType
  if (returnsRetainedObject) {
    wrappedResultType = new SwiftUnsafeVoidPointerType()
  } else if (needsResultPointer) {
    wrappedResultType = new SwiftVoidType()
  } else {
    wrappedResultType = returnType
  }
  const resultType = new SwiftResultType(wrappedResultType)
  if (wrapsResult) {
    addKnownType(
      `swift-result:${resultType.getCode('c++', { context: 'value' })}`,
      resultType,
      'swift'
    )
  }
  return {
    nativeMethod: nativeMethod,
    returnType: returnType,
    parameters: parameters,
    isThrowing: isThrowing,
    returnsRetainedObject: returnsRetainedObject,
    needsResultPointer: needsResultPointer,
    needsParameterPointers: needsParameterPointers,
    wrapsResult: wrapsResult,
    resultType: resultType,
  }
}

interface CppForwarderOptions {
  nativeMethod: Method
  swiftMethod: Method
}

export function createCppForwarderBody({
  nativeMethod,
  swiftMethod,
}: CppForwarderOptions): string {
  const cppConvertedArguments = nativeMethod.parameters.map(
    (parameter) =>
      `${getSwiftConverter(parameter.type, 'parameter-type')}::toSwift(${parameter.type.escapedName})`
  )
  const cppForwardCall = `${swiftMethod.name}(${cppConvertedArguments.join(', ')})`
  if (nativeMethod.returnType.kind === 'void') {
    return `
${cppForwardCall};
`.trim()
  }
  return `
auto __result = ${cppForwardCall};
return ${getSwiftConverter(nativeMethod.returnType)}::fromSwift(__result);
`.trim()
}

interface CppBridgeBodyOptions {
  callable: SwiftMethodInfo
  getCppInvocation: (args: string[]) => string
}

export function createCppBridgeBody({
  callable,
  getCppInvocation,
}: CppBridgeBodyOptions): string {
  const parameters = callable.parameters
  const swiftResultType = callable.returnType
  const resultType = callable.resultType
  const needsResultPointer = callable.needsResultPointer
  const needsParameterPointers = callable.needsParameterPointers
  const returnsRetainedObject = callable.returnsRetainedObject
  const wrapsResult = callable.wrapsResult
  const returnsVoid = callable.nativeMethod.returnType.kind === 'void'
  const cppArguments = parameters.map((parameter) => {
    if (!parameter.type.canExportToCpp) {
      return `__${parameter.native.type.escapedName}Pointer`
    }
    return parameter.native.type.escapedName
  })
  if (needsResultPointer) cppArguments.push('__outResult')
  let cppSwiftInvocation = getCppInvocation(cppArguments)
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
    if (needsResultPointer) {
      cppResultType = `Result<${swiftResultType.getCode('c++', { context: 'type-argument' })}>`
    } else {
      cppResultType = resultType.getCode('c++', { context: 'value' })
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

interface SwiftEndpointOptions {
  callable: SwiftMethodInfo
  getSwiftInvocation: (args: SwiftArgument[]) => string
}

interface SwiftEndpoint {
  returnType: SwiftType
  parameters: Parameter[]
  body: string
}

/** The exported Swift ABI uses pointers and Result where Swift requires them. */
export function createSwiftEndpoint({
  callable,
  getSwiftInvocation,
}: SwiftEndpointOptions): SwiftEndpoint {
  const parameters = callable.parameters
  const swiftResultType = callable.returnType
  const needsResultPointer = callable.needsResultPointer
  const returnsRetainedObject = callable.returnsRetainedObject
  const wrapsResult = callable.wrapsResult
  const returnsVoid = callable.nativeMethod.returnType.kind === 'void'
  const isThrowing = callable.isThrowing
  const cppResultAlias = callable.resultType.specializationName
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
  const swiftInvocation = getSwiftInvocation(swiftArguments)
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
      callable.resultType.payload,
      callable.resultType.sourceConfig,
      'bridge'
    )
  } else {
    exportedReturnType = swiftResultType
  }
  return {
    parameters: exportedParameters,
    returnType: exportedReturnType,
    body: swiftMethodBody,
  }
}

export function getSwiftMethodImports(
  callable: SwiftMethodInfo
): SourceImport<'swift'>[] {
  const publicSwiftTypes = callable.parameters
    .filter((parameter) => parameter.type.canExportToCpp)
    .map((parameter) => parameter.type)
  if (callable.wrapsResult) {
    publicSwiftTypes.push(callable.resultType)
  } else {
    publicSwiftTypes.push(callable.returnType)
  }
  const swiftParameterTypes = callable.parameters.map(
    (parameter) => parameter.type
  )
  return [
    ...getSwiftImports(publicSwiftTypes, 'public'),
    ...getSwiftImports(
      [callable.returnType, ...swiftParameterTypes],
      'internal'
    ),
  ]
}
