import { getSwiftConverter } from './SwiftConverter.js'
import { indent } from '../../utils.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { Method } from '../Method.js'
import { Parameter } from '../Parameter.js'
import { SwiftResultType } from './types/SwiftResultType.js'
import { SwiftUnsafeVoidPointerType } from './types/SwiftUnsafeVoidPointerType.js'
import { SwiftVoidType } from './types/SwiftVoidType.js'
import { addKnownType } from '../createType.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { getSwiftImports } from './getSwiftImports.js'

type SwiftHybridMethodDispatch =
  | { kind: 'instance' }
  | {
      kind: 'static' | 'constructor'
      implementation: string
      cppClassName: string
      swiftClassName: string
    }

export function createSwiftHybridMethod(
  spec: HybridObjectSpec,
  method: Method,
  memberName: string,
  registrationKind: 'method' | 'getter' | 'setter',
  isThrowing: boolean,
  dispatch: SwiftHybridMethodDispatch = { kind: 'instance' }
) {
  const hybridObjectNames = getHybridObjectName(spec.name)
  const isInstance = dispatch.kind === 'instance'
  let cppClassName = hybridObjectNames.HybridTSpecSwift
  let swiftInvocationTarget = '_swiftPart'
  let swiftMethodModifiers = 'final'
  if (dispatch.kind !== 'instance') {
    cppClassName = dispatch.cppClassName
    swiftInvocationTarget = `${spec.config.getIosModuleName()}::${dispatch.swiftClassName}`
    swiftMethodModifiers = 'static'
  }
  const swiftResultType = wrapSwiftType(method.returnType)
  const swiftParameterTypes = method.parameters.map((p) =>
    wrapSwiftType(p.type)
  )
  const swiftParameters = method.parameters.map(
    (p, index) => new Parameter(p.name, swiftParameterTypes[index]!)
  )
  const swiftSpecializedMethod = new Method(
    `${method.name}_Swift`,
    swiftResultType,
    swiftParameters
  )
  const cppHeaderDeclarations = [
    method.getCode('c++', { override: isInstance, static: !isInstance }),
    swiftSpecializedMethod.getCode('c++', { static: !isInstance }),
  ]
  const returnsVoid = method.returnType.kind === 'void'
  const cppConvertedArguments = method.parameters.map(
    (p) => `${getSwiftConverter(p.type, 'parameter-type')}::toSwift(${p.type.escapedName})`
  )
  const cppForwardCall = `${swiftSpecializedMethod.name}(${cppConvertedArguments.join(', ')})`
  let cppForwardBody: string
  if (returnsVoid) {
    cppForwardBody = `
${cppForwardCall};
`.trim()
  } else {
    cppForwardBody = `
auto __result = ${cppForwardCall};
return ${getSwiftConverter(method.returnType)}::fromSwift(__result);
`.trim()
  }
  // Non-throwing Swift accessors can still require throwing C++ conversion code.
  const cppMethodImplementations = [
    method.getCode(
      'c++',
      { classDefinitionName: cppClassName },
      cppForwardBody
    ),
  ]
  const needsParameterPointers = swiftParameterTypes.map(
    (type) => !type.canExportToCpp
  )
  // A class reference can cross the result boundary as an owned opaque pointer.
  const returnsRetainedObject = isThrowing && swiftResultType.isReferenceType
  // Swift cannot import Result<T> while a Swift-native T is incomplete.
  // Return Result<void> alongside its value buffer; Core constructs Result<T>.
  const needsResultPointer =
    !swiftResultType.canExportToCpp ||
    (isThrowing &&
      !swiftResultType.canImportFromCpp &&
      !returnsRetainedObject)
  const wrapsResult =
    isThrowing ||
    needsResultPointer ||
    needsParameterPointers.some(
      (needsParameterPointer) => needsParameterPointer
    )
  const resultType = new SwiftResultType(
    returnsRetainedObject
      ? new SwiftUnsafeVoidPointerType()
      : needsResultPointer
        ? new SwiftVoidType()
        : swiftResultType
  )
  const cppResultAlias = resultType.specializationName
  if (wrapsResult)
    addKnownType(
      `swift-result:${resultType.getCode('c++', { context: 'value' })}`,
      resultType,
      'swift'
    )
  const cppArguments = method.parameters.map((p, i) =>
    needsParameterPointers[i]
      ? `__${p.type.escapedName}Pointer`
      : p.type.escapedName
  )
  if (needsResultPointer) cppArguments.push('__outResult')
  let cppInvocationOperator = '.'
  if (!isInstance) cppInvocationOperator = '::'
  let cppSwiftInvocation = `${swiftInvocationTarget}${cppInvocationOperator}${method.name}(${cppArguments.join(', ')})`
  if (needsResultPointer) {
    cppSwiftInvocation = `
withSwiftResult<${swiftResultType.getCode('c++', { context: 'type-argument' })}>([&](void* __outResult) {
  return ${cppSwiftInvocation};
})
`.trim()
  }
  let cppMethodBody: string
  let cppResultAccess = '__result.'
  if (
    needsParameterPointers.some(
      (needsParameterPointer) => needsParameterPointer
    )
  ) {
    const cppResultType = returnsRetainedObject
      ? resultType.getCode('c++', { context: 'value' })
      : `Result<${swiftResultType.getCode('c++', { context: 'type-argument' })}>`
    let cppBorrowedInvocation = `__result.emplace(${cppSwiftInvocation});`
    for (let i = method.parameters.length - 1; i >= 0; i--) {
      const parameter = method.parameters[i]!
      if (needsParameterPointers[i]) {
        // Do not unwind C++ exceptions through Swift's borrowed pointer scopes.
        cppBorrowedInvocation = `
NitroModulesAppleSwift::withSwiftValue(${parameter.type.escapedName}, [&](const void* __${parameter.type.escapedName}Pointer) {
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
    cppResultAccess = '__result->'
  } else if (wrapsResult) {
    cppMethodBody = `auto __result = ${cppSwiftInvocation};`
  } else {
    cppMethodBody = `return ${cppSwiftInvocation};`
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
  cppMethodImplementations.push(
    swiftSpecializedMethod.getCode(
      'c++',
      { classDefinitionName: cppClassName },
      cppMethodBody
    )
  )
  const registrationMethod = {
    method: 'registerHybridMethod',
    getter: 'registerHybridGetter',
    setter: 'registerHybridSetter',
  }[registrationKind]
  const registrationName =
    registrationKind === 'method' ? method.name : memberName
  const cppMethodRegistrations: string[] = []
  if (isInstance) {
    cppMethodRegistrations.push(
      `prototype.${registrationMethod}("${registrationName}", &${cppClassName}::${swiftSpecializedMethod.name});`
    )
  }

  const swiftParameterDeclarations = swiftParameters.map((p, i) =>
    needsParameterPointers[i]
      ? `${p.type.escapedName}: UnsafeRawPointer`
      : p.getCode('swift')
  )
  if (needsResultPointer) {
    swiftParameterDeclarations.push('__outResult: UnsafeMutableRawPointer')
  }
  const swiftArguments = method.parameters.map((parameter, index) => {
    const swiftParameterType = swiftParameterTypes[index]!
    let swiftArgument = parameter.type.escapedName
    if (needsParameterPointers[index]) {
      swiftArgument = `${swiftArgument}.load(as: ${swiftParameterType.getCode('swift', { context: 'type-argument' })}.self)`
    }
    return swiftParameterType.toSwift(swiftArgument)
  })
  const namedSwiftArguments = method.parameters
    .map((parameter, index) => `${parameter.name}: ${swiftArguments[index]}`)
    .join(', ')
  let swiftInvocation: string
  switch (registrationKind) {
    case 'method': {
      const prefix = isThrowing ? 'try ' : ''
      switch (dispatch.kind) {
        case 'instance':
          swiftInvocation = `${prefix}__implementation.${method.name}(${namedSwiftArguments})`
          break
        case 'static':
          swiftInvocation = `${prefix}${dispatch.implementation}.${method.name}(${namedSwiftArguments})`
          break
        case 'constructor':
          swiftInvocation = `${prefix}${dispatch.implementation}(${namedSwiftArguments})`
          break
      }
      break
    }
    case 'getter':
      swiftInvocation = `__implementation.${memberName}`
      break
    case 'setter':
      swiftInvocation = `__implementation.${memberName} = ${swiftArguments[0]!}`
      break
  }
  let swiftMethodBody = swiftInvocation
  let swiftReturnType = swiftResultType.getCode('swift', { context: 'return' })
  if (!returnsVoid) {
    let swiftConvertedResult = swiftResultType.fromSwift('value')
    if (returnsRetainedObject) swiftConvertedResult += '.toUnsafe()'
    swiftMethodBody = `let value = ${swiftInvocation}`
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
    swiftReturnType = `bridge.${cppResultAlias}`
    if (returnsVoid || needsResultPointer) {
      swiftMethodBody = `
${swiftMethodBody}
return bridge.${cppResultAlias}.withValue()
`.trim()
    }
  }
  if (isThrowing) {
    const swiftCatchBody = `return bridge.${cppResultAlias}.withError(error.toCpp())`
    swiftMethodBody = `
do {
  ${indent(swiftMethodBody, '  ')}
} catch {
  ${indent(swiftCatchBody, '  ')}
}
`.trim()
  }
  const swiftMethodImplementations = [
    `
public ${swiftMethodModifiers} func ${method.name}(${swiftParameterDeclarations.join(', ')}) -> ${swiftReturnType} {
  ${indent(swiftMethodBody, '  ')}
}
`.trim(),
  ]
  const publicSwiftTypes = [
    ...swiftParameterTypes.filter((_, index) => !needsParameterPointers[index]),
    wrapsResult ? resultType : swiftResultType,
  ]
  return {
    swiftImports: [
      ...getSwiftImports(publicSwiftTypes, 'public'),
      ...getSwiftImports([swiftResultType, ...swiftParameterTypes], 'internal'),
    ],
    cppHeaderDeclarations,
    cppMethodImplementations,
    swiftMethodImplementations,
    cppMethodRegistrations,
  }
}
