import { NitroConfig } from '../../config/NitroConfig.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import type { SourceImport } from '../SourceFile.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { getHybridObjectBridgeNames } from './SwiftHybridObjectHelpers.js'

interface Props {
  /**
   * The name of the Hybrid Object under which it should be registered and exposed to JS to.
   */
  hybridObjectName: string
  /**
   * The name of the Swift class that will be default-constructed
   */
  swiftClassName: string
}

interface SwiftHybridObjectRegistration {
  cppCode: string
  swiftRegistrationMethods: string
  requiredImports: SourceImport[]
}

export function getAutolinkingNamespace() {
  const swiftNamespace = NitroConfig.current.getIosModuleName()
  const autolinkingClassName = `${swiftNamespace}Autolinking`
  return `${swiftNamespace}::${autolinkingClassName}`
}

export function getHybridObjectConstructorCall(
  hybridObjectName: string
): string {
  const namespace = getAutolinkingNamespace()
  return `${namespace}::create${hybridObjectName}();`
}

export function createSwiftHybridObjectRegistration({
  hybridObjectName,
  swiftClassName,
}: Props): SwiftHybridObjectRegistration {
  const { HybridTSpecSwift } = getHybridObjectName(hybridObjectName)

  const type = new HybridObjectType(
    hybridObjectName,
    'swift',
    [],
    NitroConfig.current
  )
  const bridge = getHybridObjectBridgeNames(type)
  const namespace = NitroConfig.current.getSwiftBridgeNamespace('swift')

  return {
    swiftRegistrationMethods: `
public static func create${hybridObjectName}() -> ${namespace}.${bridge.strong} {
  let hybridObject = ${swiftClassName}()
  return hybridObject.getCxxWrapper().getCxxPart()
}
`.trim(),
    requiredImports: [
      {
        language: 'c++',
        declaration: { name: `${HybridTSpecSwift}.hpp`, space: 'user' },
      },
    ],
    cppCode: `
HybridObjectRegistry::registerHybridObjectConstructor(
  "${hybridObjectName}",
  []() -> std::shared_ptr<HybridObject> {
    ${type.getCode('c++', { context: 'value' })} hybridObject = ${getHybridObjectConstructorCall(hybridObjectName)}
    return hybridObject;
  }
);
`.trim(),
  }
}
