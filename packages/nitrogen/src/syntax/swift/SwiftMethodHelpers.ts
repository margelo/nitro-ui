import type { Method } from '../Method.js'
import type { StaticMethodOptions } from '../StaticMethod.js'
import { Parameter } from '../Parameter.js'
import type { SourceImport } from '../SourceFile.js'
import { addKnownType } from '../createType.js'
import { indent } from '../../utils.js'
import { getSwiftImports } from './getSwiftImports.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { SwiftResultType } from './types/SwiftResultType.js'
import type { SwiftType } from './types/SwiftType.js'

export interface SwiftArgument {
  name: string
  code: string
}

/** A value passed between C++ and a Swift function exported to C++. */
interface SwiftBridgeParameter {
  name: string
  /** The value's representation in the Swift function's signature. */
  type: SwiftType
}

interface SwiftMethodParameter {
  native: Parameter
  type: SwiftType
  exported: SwiftBridgeParameter
}

export interface SwiftMethodDefinition {
  method: Method
  body: string
}

/** How a constructor or static method's `_cxx` endpoint takes part in class inheritance. */
export type SwiftClassMethodOptions = Pick<StaticMethodOptions, 'override'>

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
  /** How the exported Swift function returns `returnType`. */
  exportedReturnType: SwiftType
  parameters: SwiftMethodParameter[]
  isThrowing: boolean
  resultType: SwiftResultType
}

interface PrepareSwiftMethodOptions {
  /** Whether the exported Swift function returns a `Result` that carries errors. */
  isThrowing: boolean
  /** How the exported Swift function returns its value, if not as `returnType`. */
  exportedReturnType?: SwiftType
}

export function prepareSwiftMethod(
  nativeMethod: Method,
  { isThrowing, exportedReturnType: returnTypeOverride }: PrepareSwiftMethodOptions
): SwiftMethodInfo {
  const returnType = wrapSwiftType(nativeMethod.returnType)
  const parameters = nativeMethod.parameters.map((parameter) => {
    const swiftType = wrapSwiftType(parameter.type)
    return {
      native: parameter,
      type: swiftType,
      exported: { name: parameter.type.escapedName, type: swiftType.exposedType },
    }
  })
  let exportedReturnType: SwiftType
  if (returnTypeOverride != null) {
    exportedReturnType = returnTypeOverride
  } else if (isThrowing) {
    // Result payloads use the C++ type, which -Swift.h prints when nested.
    exportedReturnType = returnType
  } else {
    exportedReturnType = returnType.exposedType
  }
  const resultType = new SwiftResultType(exportedReturnType)
  if (isThrowing) {
    addKnownType(
      `swift-result:${resultType.getCode('c++', { context: 'value' })}`,
      resultType,
      'swift'
    )
  }
  // Only exported signatures use a type's exposed form, e.g. a box, so it
  // needs its own C++ helpers.
  const exposedTypes = [
    ...parameters.map(({ type, exported }) => ({ type: type, exposed: exported.type })),
    { type: returnType, exposed: exportedReturnType },
  ]
  for (const { type, exposed } of exposedTypes) {
    if (exposed === type) continue
    addKnownType(
      `swift-exposed:${exposed.getCode('c++', { context: 'value' })}`,
      exposed,
      'swift'
    )
  }
  return {
    nativeMethod: nativeMethod,
    returnType: returnType,
    exportedReturnType: exportedReturnType,
    parameters: parameters,
    isThrowing: isThrowing,
    resultType: resultType,
  }
}

interface CppToSwiftCallOptions {
  callable: SwiftMethodInfo
  /** Calls the exported Swift function with its C++ arguments. */
  getCppInvocation: (args: string[]) => string
  /** Converts the Swift function's result to the C++ return value. Moves it by default. */
  getCppReturnValue?: (result: string) => string
}

/**
 * C++ code that calls an exported Swift function and returns its value.
 * Throwing functions return a Result, whose error C++ rethrows.
 */
export function createCppToSwiftCall({
  callable,
  getCppInvocation,
  getCppReturnValue = (result) => `std::move(${result})`,
}: CppToSwiftCallOptions): string {
  const cppArguments = callable.parameters.map(({ exported }) => exported.name)
  const cppSwiftInvocation = getCppInvocation(cppArguments)
  const returnsVoid = callable.nativeMethod.returnType.kind === 'void'
  if (!callable.isThrowing) {
    if (returnsVoid) {
      return `
${cppSwiftInvocation};
`.trim()
    }
    return `
return ${cppSwiftInvocation};
`.trim()
  }
  return createCppResultUnwrap({
    cppInvocation: cppSwiftInvocation,
    returnsVoid: returnsVoid,
    getCppReturnValue: getCppReturnValue,
  })
}

interface CppResultUnwrapOptions {
  /** The C++ call that returns the Result. */
  cppInvocation: string
  returnsVoid: boolean
  /** Converts the Result's value to the C++ return value. */
  getCppReturnValue: (result: string) => string
}

/** C++ statements that rethrow the error of a Result from Swift, or return its value. */
export function createCppResultUnwrap({
  cppInvocation,
  returnsVoid,
  getCppReturnValue,
}: CppResultUnwrapOptions): string {
  const cppErrorCheckCode = `
auto __result = ${cppInvocation};
if (__result.hasError()) [[unlikely]] {
  std::rethrow_exception(__result.error());
}
`.trim()
  if (returnsVoid) {
    return cppErrorCheckCode
  }
  const cppReturnValue = getCppReturnValue('__result.value()')
  return `
${cppErrorCheckCode}
return ${cppReturnValue};
`.trim()
}

interface SwiftResultBodyOptions {
  /** The Swift call that produces the value. */
  invocation: string
  returnType: SwiftType
  /** The Swift name of the Result returned to C++. */
  resultType: string
  returnsVoid: boolean
}

/** Swift statements that return the value of `invocation` to C++ as a Result. */
export function createSwiftResultBody({
  invocation,
  returnType,
  resultType,
  returnsVoid,
}: SwiftResultBodyOptions): string {
  if (returnsVoid) {
    return `
${invocation}
return ${resultType}.withValue()
`.trim()
  }
  // The unlabeled withValue takes a const reference and copies the value.
  const swiftToCppValueCode = returnType.fromSwift('value')
  return `
let value = ${invocation}
return ${resultType}.withValue(consuming: ${swiftToCppValueCode})
`.trim()
}

/** Swift catches errors from `body` and returns them to C++ in a Result. */
export function createSwiftCatchBody(body: string, resultType: string): string {
  const swiftCatchBody = `
return ${resultType}.withError(error.toCpp())
`.trim()
  return `
do {
  ${indent(body, '  ')}
} catch {
  ${indent(swiftCatchBody, '  ')}
}
`.trim()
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

/** The exported Swift function converts its C++ arguments and result in Swift. */
export function createSwiftEndpoint({
  callable,
  getSwiftInvocation,
}: SwiftEndpointOptions): SwiftEndpoint {
  const exportedReturnType = callable.exportedReturnType
  const returnsVoid = callable.nativeMethod.returnType.kind === 'void'
  const exportedParameters = callable.parameters.map(
    ({ exported }) =>
      new Parameter(exported.name, exported.type, { generated: true })
  )
  const swiftArguments = callable.parameters.map(({ native, exported }) => ({
    name: native.name,
    code: exported.type.toSwift(exported.name),
  }))
  const swiftInvocation = getSwiftInvocation(swiftArguments)
  if (!callable.isThrowing) {
    let swiftMethodBody = swiftInvocation
    if (!returnsVoid) {
      const swiftToCppValueCode = exportedReturnType.fromSwift('value')
      swiftMethodBody = `
let value = ${swiftInvocation}
return ${swiftToCppValueCode}
`.trim()
    }
    return {
      parameters: exportedParameters,
      returnType: exportedReturnType,
      body: swiftMethodBody,
    }
  }
  const swiftResultType = `bridge.${callable.resultType.specializationName}`
  const swiftResultBody = createSwiftResultBody({
    invocation: swiftInvocation,
    returnType: exportedReturnType,
    resultType: swiftResultType,
    returnsVoid: returnsVoid,
  })
  const swiftMethodBody = createSwiftCatchBody(swiftResultBody, swiftResultType)
  return {
    parameters: exportedParameters,
    returnType: new SwiftResultType(
      callable.resultType.payload,
      callable.resultType.sourceConfig,
      'bridge'
    ),
    body: swiftMethodBody,
  }
}

export function getSwiftMethodImports(
  callable: SwiftMethodInfo
): SourceImport<'swift'>[] {
  const publicSwiftTypes = callable.parameters.map(
    (parameter) => parameter.exported.type
  )
  if (callable.isThrowing) {
    publicSwiftTypes.push(callable.resultType)
  } else {
    publicSwiftTypes.push(callable.exportedReturnType)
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
