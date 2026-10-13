import type { HybridObjectSpec } from '../../syntax/HybridObjectSpec.js'
import type { SourceImport } from '../../syntax/SourceFile.js'
import { getHybridObjectName } from '../../syntax/getHybridObjectName.js'
import { getSwiftHybridMethodName } from '../../syntax/swift/SwiftHybridMethod.js'
import { HybridObjectType } from '../../syntax/types/HybridObjectType.js'
import { indent } from '../../utils.js'

export interface HybridClassRegistration {
  imports: SourceImport[]
  definitions: string[]
  registration: string
}

export function createHybridClassRegistration(
  spec: HybridObjectSpec
): HybridClassRegistration {
  const specType = new HybridObjectType(spec)
  const { HybridTSpec } = getHybridObjectName(spec.name)
  const imports: SourceImport[] = [
    {
      language: 'c++',
      declaration: specType.getCppHeader(),
    },
  ]
  let prototypeClass = HybridTSpec
  if (spec.language === 'swift') {
    prototypeClass = getHybridObjectName(spec.name).HybridTSpecSwift
    imports.push({
      language: 'c++',
      declaration: { name: `${prototypeClass}.hpp`, space: 'user' },
    })
  }
  const definitions: string[] = []
  const staticRegistrations: string[] = []
  let constructor = 'std::nullopt'
  const hasClassCalls =
    spec.constructor != null || spec.staticMethods.length > 0
  if (hasClassCalls) {
    if (spec.implementation == null) {
      throw new Error(
        `${spec.name}: Constructors and static methods require an implementation.`
      )
    }
    switch (spec.language) {
      case 'swift': {
        const helper = getHybridObjectName(spec.name).HybridTSpecSwift
        if (spec.constructor != null) {
          const methodName = getSwiftHybridMethodName(spec.constructor)
          constructor = `HybridFunction::createStaticHybridFunction("${spec.name}", &${helper}::${methodName}_Swift)`
        }
        for (const method of spec.staticMethods) {
          const methodName = getSwiftHybridMethodName(method)
          staticRegistrations.push(
            `HybridFunction::createStaticHybridFunction("${method.name}", &${helper}::${methodName}_Swift)`
          )
        }
        break
      }
      case 'c++': {
        const implementation = [
          '',
          ...spec.implementation.namespace,
          spec.implementation.className,
        ].join('::')
        const include = spec.implementation.include
        const headerName = include.slice(1, -1)
        const headerSpace = include.startsWith('<') ? 'system' : 'user'
        const helper = `${HybridTSpec}Class`
        const adapters: string[] = []
        imports.push({
          language: 'c++',
          declaration: { name: 'utility', space: 'system' },
        })
        imports.push({
          language: 'c++',
          declaration: { name: headerName, space: headerSpace },
        })
        if (spec.constructor != null) {
          const method = spec.constructor.toStaticMethod(specType)
          const argumentTypes = method.parameters.map(
            (parameter) => `decltype(${parameter.type.escapedName})`
          )
          const argumentsCode = method.parameters.map(
            (parameter) =>
              `std::forward<decltype(${parameter.type.escapedName})>(${parameter.type.escapedName})`
          )
          const constructibleArguments = [implementation, ...argumentTypes]
          const constructorBody = `
static_assert(std::is_constructible_v<${constructibleArguments.join(', ')}>,
              "${spec.name}: ${implementation} must implement the declared public constructor.");
return std::make_shared<${implementation}>(${argumentsCode.join(', ')});
`.trim()
          adapters.push(method.getCode('c++', {}, constructorBody))
          imports.push(...method.getRequiredImports('c++'))
          constructor = `HybridFunction::createStaticHybridFunction("${spec.name}", &${helper}::constructor)`
        }
        for (const method of spec.staticMethods) {
          const argumentsCode = method.parameters.map(
            (parameter) =>
              `std::forward<decltype(${parameter.type.escapedName})>(${parameter.type.escapedName})`
          )
          const staticCallBody = `
return ${implementation}::${method.name}(${argumentsCode.join(', ')});
`.trim()
          adapters.push(method.getCode('c++', {}, staticCallBody))
          imports.push(...method.getRequiredImports('c++'))
          staticRegistrations.push(
            `HybridFunction::createStaticHybridFunction("${method.name}", &${helper}::${method.name})`
          )
        }
        const helperDefinition = `
struct ${helper} final {
  ${indent(adapters.join('\n\n'), '  ')}
};
`.trim()
        definitions.push(helperDefinition)
        break
      }
      case 'kotlin':
        throw new Error(
          `${spec.name}: Kotlin class construction and static methods are not supported yet.`
        )
    }
  }
  let registration = `
HybridObjectRegistry::registerHybridClass("${spec.name}", ${prototypeClass}::HybridPrototype::get());
`.trim()
  if (hasClassCalls) {
    registration = `
HybridObjectRegistry::registerHybridClass(
  "${spec.name}", ${prototypeClass}::HybridPrototype::get(),
  ${constructor},
  {
    ${indent(staticRegistrations.join(',\n'), '    ')}
  }
);
`.trim()
  }
  return {
    imports: imports,
    definitions: definitions,
    registration: registration,
  }
}
