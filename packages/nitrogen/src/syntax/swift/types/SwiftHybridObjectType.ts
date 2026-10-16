import type { GetCodeOptions } from '../../types/Type.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import { indent } from '../../../utils.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import { getHybridObjectName } from '../../getHybridObjectName.js'
import { HybridObjectType } from '../../types/HybridObjectType.js'
import { getHybridObjectBridgeNames } from '../SwiftHybridObjectHelpers.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceImport } from '../../SourceFile.js'
import { getSwiftBridgeImports } from '../getSwiftImports.js'
import type { SwiftType } from './SwiftType.js'
import { SwiftRetainedPointerType } from './SwiftRetainedPointerType.js'

export class SwiftHybridObjectType
  extends HybridObjectType
  implements SwiftType
{
  override readonly baseTypes: SwiftHybridObjectType[]

  constructor(readonly type: HybridObjectType) {
    const baseTypes = type.baseTypes.map(
      (base) => new SwiftHybridObjectType(base)
    )
    super(
      type.hybridObjectName,
      type.implementationLanguage,
      baseTypes,
      type.sourceConfig
    )
    this.baseTypes = baseTypes
  }

  /** The Swift class that wraps the implementation for C++ (`HybridTSpec_cxx`). */
  get name(): string {
    return getHybridObjectName(this.type.hybridObjectName).HybridTSpecCxx
  }
  get moduleName(): string {
    return this.type.sourceConfig.getIosModuleName()
  }

  toSwift(cppValue: string): string {
    const { get } = getHybridObjectBridgeNames(this.type)
    const pointer = new SwiftRetainedPointerType(this)
    return pointer.toSwift(`bridge.${get}(${cppValue})`)
  }
  fromSwift(swiftValue: string): string {
    return `${swiftValue}.getCxxWrapper().getCxxPart()`
  }
  get exposedType(): SwiftType {
    return this
  }
  readonly isCppTriviallyCopyable = false

  /** Swift expression: the implementation that a `_cxx` `wrapper` holds. */
  getImplementation(wrapper: string): string {
    const { HybridTSpec } = getHybridObjectName(this.type.hybridObjectName)
    return `${wrapper}.get${HybridTSpec}()`
  }

  /** The header declaring the C++ class that wraps this Swift implementation. */
  getCxxPartHeader(): { name: string; space: 'user' | 'system' } {
    const { HybridTSpecSwift } = getHybridObjectName(this.hybridObjectName)
    return this.sourceConfig.getCxxHeader(`${HybridTSpecSwift}.hpp`)
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'swift':
        return `bridge.${getHybridObjectBridgeNames(this.type).strong}`
      default:
        return super.getCode(language, options)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return [
      ...this.baseTypes.flatMap((base) => base.requiredCppHelpers),
      ...this.createCppHelpers(),
    ]
  }

  override getRequiredImports(language: Language): SourceImport[] {
    switch (language) {
      case 'swift':
        // Conversions name the `_cxx` class, which the public type's imports provide.
        return getSwiftBridgeImports()
      default:
        return this.type.getRequiredImports(language)
    }
  }

  private createCppHelpers(): CppHelper[] {
    const type = this.type
    const bridge = getHybridObjectBridgeNames(type)
    const names = getHybridObjectName(type.hybridObjectName)
    const headerImports: SourceImport[] = [
      ...type.getRequiredImports('c++'),
      {
        language: 'c++',
        declaration: {
          name: 'NitroModulesCxx/NitroDefines.hpp',
          space: 'system',
        },
      },
    ]
    const pointer = new SwiftRetainedPointerType(this)
    const pointerParameterType = pointer.getCode('c++', { context: 'parameter' })
    const pointerReturnType = pointer.getCode('c++', { context: 'return' })
    const createSignature = `${bridge.strong} ${bridge.create}(${pointerParameterType} pointer)`
    const getSignature = `${pointerReturnType} ${bridge.get}(const ${bridge.strong}& value)`
    let swiftToCppBody: string
    let cppToSwiftBody: string
    let implementationImports: SourceImport[]
    if (type.sourceConfig.isExternalConfig) {
      // The owning module's bridge wraps and unwraps its Swift implementations.
      const namespace = type.sourceConfig.getSwiftBridgeNamespace('c++')
      const localNames = getHybridObjectBridgeNames(
        new HybridObjectType(
          type.hybridObjectName,
          type.implementationLanguage,
          [],
          NitroConfig.current
        )
      )
      swiftToCppBody = `
return ${namespace}::${localNames.create}(pointer);
`.trim()
      cppToSwiftBody = `
return ${namespace}::${localNames.get}(value);
`.trim()
      implementationImports = [
        {
          language: 'c++',
          declaration: type.sourceConfig.getCxxHeader(
            `${type.sourceConfig.getSwiftBridgeHeaderName()}.hpp`
          ),
        },
      ]
    } else {
      const implementation = type.sourceConfig.getCxxNamespace(
        'c++',
        names.HybridTSpecSwift
      )
      const swiftPart = pointer.take('c++', 'pointer')
      const swiftPartPointer = pointer.retain('wrapper->getSwiftPart()')
      swiftToCppBody = `
return std::make_shared<${implementation}>(${swiftPart});
`.trim()
      // Swift calls this, so the exception cannot reach JS and terminates the
      // app. Only debug builds check for C++ implementations of Swift specs.
      cppToSwiftBody = `
auto wrapper = std::dynamic_pointer_cast<${implementation}>(value);
#ifdef NITRO_DEBUG
if (wrapper == nullptr) [[unlikely]] {
  throw std::runtime_error("${names.HybridTSpec} is not implemented in Swift");
}
#endif
return ${swiftPartPointer};
`.trim()
      implementationImports = [
        { language: 'c++', declaration: this.getCxxPartHeader() },
      ]
    }
    const strongType = type.getCode('c++', { context: 'value' })
    const weakType = type.getCode('c++', { context: 'value', mode: 'weak' })
    const strongAliasCode = `
using ${bridge.strong} = ${strongType};
`.trim()
    const weakAliasCode = `
using ${bridge.weak} = ${weakType};
`.trim()
    const weakifyCode = `
inline ${bridge.weak} ${bridge.weakify}(const ${bridge.strong}& value) { return value; }
`.trim()
    const swiftToCppDeclarationCode = `
${createSignature};
`.trim()
    const swiftToCppImplementationCode = `
${createSignature} {
  ${indent(swiftToCppBody, '  ')}
}
`.trim()
    const cppToSwiftDeclarationCode = `
${getSignature};
`.trim()
    const cppToSwiftImplementationCode = `
${getSignature} {
  ${indent(cppToSwiftBody, '  ')}
}
`.trim()
    const upcastHelpers = type.baseTypes.map((base): CppHelper => {
      const baseType = base.getCode('c++', { context: 'value' })
      const signature = `${baseType} upcast_${type.hybridObjectName}_to_${base.hybridObjectName}(const ${bridge.strong}& value)`
      const imports = [...headerImports, ...base.getRequiredImports('c++')]
      const upcastDeclarationCode = `
${signature};
`.trim()
      const upcastImplementationCode = `
${signature} { return value; }
`.trim()
      return {
        header: { code: upcastDeclarationCode, requiredImports: imports },
        implementation: {
          code: upcastImplementationCode,
          requiredImports: imports,
        },
      }
    })
    return [
      {
        header: { code: strongAliasCode, requiredImports: headerImports },
      },
      {
        header: { code: weakAliasCode, requiredImports: headerImports },
      },
      {
        header: { code: weakifyCode, requiredImports: [] },
      },
      {
        header: { code: swiftToCppDeclarationCode, requiredImports: [] },
        implementation: {
          code: swiftToCppImplementationCode,
          requiredImports: implementationImports,
        },
      },
      {
        header: { code: cppToSwiftDeclarationCode, requiredImports: [] },
        implementation: {
          code: cppToSwiftImplementationCode,
          requiredImports: implementationImports,
        },
      },
      ...upcastHelpers,
    ]
  }
}
