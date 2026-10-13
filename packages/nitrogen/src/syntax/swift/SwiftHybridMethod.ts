import { getSwiftConverter } from './SwiftConverter.js'
import { indent } from '../../utils.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { Constructor } from '../Constructor.js'
import { Method } from '../Method.js'
import { StaticMethod } from '../StaticMethod.js'
import { Parameter } from '../Parameter.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { SwiftResultType } from './types/SwiftResultType.js'
import { SwiftUnsafeVoidPointerType } from './types/SwiftUnsafeVoidPointerType.js'
import { SwiftVoidType } from './types/SwiftVoidType.js'
import type { SwiftType } from './types/SwiftType.js'
import { addKnownType } from '../createType.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { getSwiftImports } from './getSwiftImports.js'
import { getSwiftHybridImplementationName } from './SwiftHybridImplementation.js'

/** Class calls use reserved names so they can coexist with instance methods. */
export function getSwiftHybridMethodName(
  method: Method | StaticMethod | Constructor
): string {
  if (method instanceof Constructor) return '__constructor'
  if (method.kind === 'static') return `__static_${method.name}`
  return method.name
}

export interface SwiftHybridMethodOptions {
  spec: HybridObjectSpec<'swift'>
  method: Method | StaticMethod | Constructor
  memberName?: string
  registrationKind?: 'method' | 'getter' | 'setter'
  isThrowing?: boolean
}

export function createSwiftHybridMethod({
  spec,
  method,
  memberName,
  registrationKind = 'method',
  isThrowing = true,
}: SwiftHybridMethodOptions) {
  const hybridObjectNames = getHybridObjectName(spec.name)
  let callable: Method | StaticMethod
  if (method instanceof Constructor) {
    callable = method.toStaticMethod(new HybridObjectType(spec))
  } else {
    callable = method
  }
  const isInstance = callable.kind === 'instance'
  const bridgeMethodName = getSwiftHybridMethodName(method)
  const cppClassName = hybridObjectNames.HybridTSpecSwift
  let swiftInvocationTarget: string
  if (isInstance) {
    swiftInvocationTarget = '_swiftPart'
  } else {
    swiftInvocationTarget = `${spec.config.getIosModuleName()}::${hybridObjectNames.HybridTSpecCxx}`
  }
  const cppInvocationOperator = isInstance ? '.' : '::'
  const swiftMethodModifiers = isInstance ? 'final' : 'static'
  const swiftResultType = wrapSwiftType(callable.returnType)
  const parameters = callable.parameters.map((parameter) => {
    const swiftType = wrapSwiftType(parameter.type)
    return {
      native: parameter,
      swift: new Parameter(parameter.name, swiftType),
      type: swiftType,
      needsPointer: !swiftType.canExportToCpp,
    }
  })
  const swiftParameters = parameters.map((parameter) => parameter.swift)
  let swiftSpecializedMethod: Method | StaticMethod
  let cppDeclaration: string
  if (callable.kind === 'instance') {
    swiftSpecializedMethod = new Method(
      `${callable.name}_Swift`,
      swiftResultType,
      swiftParameters
    )
    cppDeclaration = callable.getCode('c++', { override: true })
  } else {
    swiftSpecializedMethod = new StaticMethod(
      `${callable.name}_Swift`,
      swiftResultType,
      swiftParameters
    )
    cppDeclaration = callable.getCode('c++', { name: bridgeMethodName })
  }
  const cppSpecializedName = `${bridgeMethodName}_Swift`
  const cppHeaderDeclarations = [
    cppDeclaration,
    swiftSpecializedMethod.getCode('c++', { name: cppSpecializedName }),
  ]
  const returnsVoid = callable.returnType.kind === 'void'
  const cppConvertedArguments = callable.parameters.map(
    (parameter) =>
      `${getSwiftConverter(parameter.type, 'parameter-type')}::toSwift(${parameter.type.escapedName})`
  )
  const cppForwardCall = `${cppSpecializedName}(${cppConvertedArguments.join(', ')})`
  let cppForwardBody: string
  if (returnsVoid) {
    cppForwardBody = `
${cppForwardCall};
`.trim()
  } else {
    cppForwardBody = `
auto __result = ${cppForwardCall};
return ${getSwiftConverter(callable.returnType)}::fromSwift(__result);
`.trim()
  }
  // Non-throwing Swift accessors can still require throwing C++ conversion code.
  const cppMethodImplementations = [
    callable.getCode(
      'c++',
      { name: bridgeMethodName, classDefinitionName: cppClassName },
      cppForwardBody
    ),
  ]
  // A class reference can cross the result boundary as an owned opaque pointer.
  const returnsRetainedObject = isThrowing && swiftResultType.isReferenceType
  // Swift cannot import Result<T> while a Swift-native T is incomplete.
  // Return Result<void> alongside its value buffer; Core constructs Result<T>.
  const needsResultPointer =
    !swiftResultType.canExportToCpp ||
    (isThrowing && !swiftResultType.canImportFromCpp && !returnsRetainedObject)
  const needsParameterPointers = parameters.some(
    (parameter) => parameter.needsPointer
  )
  const wrapsResult = isThrowing || needsResultPointer || needsParameterPointers
  let wrappedResultType: SwiftType
  if (returnsRetainedObject) {
    wrappedResultType = new SwiftUnsafeVoidPointerType()
  } else if (needsResultPointer) {
    wrappedResultType = new SwiftVoidType()
  } else {
    wrappedResultType = swiftResultType
  }
  const resultType = new SwiftResultType(wrappedResultType)
  const cppResultAlias = resultType.specializationName
  if (wrapsResult) {
    addKnownType(
      `swift-result:${resultType.getCode('c++', { context: 'value' })}`,
      resultType,
      'swift'
    )
  }
  const cppArguments = parameters.map((parameter) => {
    if (parameter.needsPointer) {
      return `__${parameter.native.type.escapedName}Pointer`
    }
    return parameter.native.type.escapedName
  })
  if (needsResultPointer) cppArguments.push('__outResult')
  let cppSwiftInvocation = `${swiftInvocationTarget}${cppInvocationOperator}${bridgeMethodName}(${cppArguments.join(', ')})`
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
      if (parameter.needsPointer) {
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
  cppMethodImplementations.push(
    swiftSpecializedMethod.getCode(
      'c++',
      { name: cppSpecializedName, classDefinitionName: cppClassName },
      cppMethodBody
    )
  )
  const registrationMethod = {
    method: 'registerHybridMethod',
    getter: 'registerHybridGetter',
    setter: 'registerHybridSetter',
  }[registrationKind]
  let registrationName = callable.name
  if (registrationKind !== 'method')
    registrationName = memberName ?? callable.name
  const cppMethodRegistrations: string[] = []
  if (isInstance) {
    cppMethodRegistrations.push(
      `prototype.${registrationMethod}("${registrationName}", &${cppClassName}::${cppSpecializedName});`
    )
  }

  const swiftParameterDeclarations = parameters.map((parameter) => {
    if (parameter.needsPointer) {
      return `${parameter.swift.type.escapedName}: UnsafeRawPointer`
    }
    return parameter.swift.getCode('swift')
  })
  if (needsResultPointer) {
    swiftParameterDeclarations.push('__outResult: UnsafeMutableRawPointer')
  }
  const swiftArguments = parameters.map((parameter) => {
    let swiftArgument = parameter.native.type.escapedName
    if (parameter.needsPointer) {
      swiftArgument = `${swiftArgument}.load(as: ${parameter.type.getCode('swift', { context: 'type-argument' })}.self)`
    }
    return {
      name: parameter.native.name,
      code: parameter.type.toSwift(swiftArgument),
    }
  })
  const namedSwiftArguments = swiftArguments
    .map((argument) => `${argument.name}: ${argument.code}`)
    .join(', ')
  let swiftInvocation: string
  switch (registrationKind) {
    case 'method': {
      const prefix = isThrowing ? 'try ' : ''
      if (method instanceof Constructor) {
        const implementation = getSwiftHybridImplementationName(spec)
        swiftInvocation = `${prefix}${implementation}(${namedSwiftArguments})`
      } else if (method.kind === 'static') {
        const implementation = getSwiftHybridImplementationName(spec)
        swiftInvocation = `${prefix}${implementation}.${method.name}(${namedSwiftArguments})`
      } else {
        swiftInvocation = `${prefix}__implementation.${method.name}(${namedSwiftArguments})`
      }
      break
    }
    case 'getter':
      swiftInvocation = `__implementation.${memberName}`
      break
    case 'setter': {
      const argument = swiftArguments[0]
      if (argument == null) {
        throw new Error('A Swift property setter requires a value parameter.')
      }
      swiftInvocation = `__implementation.${memberName} = ${argument.code}`
      break
    }
  }
  let swiftMethodBody = swiftInvocation
  let swiftReturnType = swiftResultType.getCode('swift', { context: 'return' })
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
    swiftReturnType = `bridge.${cppResultAlias}`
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
  const swiftMethodImplementations = [
    `
public ${swiftMethodModifiers} func ${bridgeMethodName}(${swiftParameterDeclarations.join(', ')}) -> ${swiftReturnType} {
  ${indent(swiftMethodBody, '  ')}
}
`.trim(),
  ]
  const publicSwiftTypes = parameters
    .filter((parameter) => !parameter.needsPointer)
    .map((parameter) => parameter.type)
  if (wrapsResult) {
    publicSwiftTypes.push(resultType)
  } else {
    publicSwiftTypes.push(swiftResultType)
  }
  const swiftParameterTypes = parameters.map((parameter) => parameter.type)
  return {
    swiftImports: [
      ...getSwiftImports(publicSwiftTypes, 'public'),
      ...getSwiftImports([swiftResultType, ...swiftParameterTypes], 'internal'),
    ],
    cppHeaderDeclarations: cppHeaderDeclarations,
    cppMethodImplementations: cppMethodImplementations,
    swiftMethodImplementations: swiftMethodImplementations,
    cppMethodRegistrations: cppMethodRegistrations,
  }
}
