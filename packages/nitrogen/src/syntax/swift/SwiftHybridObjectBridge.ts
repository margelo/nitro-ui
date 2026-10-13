import { indent } from '../../utils.js'
import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { createFileMetadataString } from '../helpers.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { getHybridObjectBridgeNames } from './SwiftHybridObjectHelpers.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'

import { SwiftInstanceMethod } from './SwiftInstanceMethod.js'
import { SwiftStaticMethod } from './SwiftStaticMethod.js'
import { SwiftConstructor } from './SwiftConstructor.js'
import { getSwiftHybridImplementationName } from './SwiftHybridImplementation.js'
import { getImportsCode } from '../getImportCode.js'
import { getSwiftImports } from './getSwiftImports.js'

export function createSwiftHybridObjectCxxBridge(
  spec: HybridObjectSpec<'swift'>
): SourceFile[] {
  const hybridObjectNames = getHybridObjectName(spec.name)
  const swiftModuleName = spec.config.getIosModuleName()
  const cppNamespace = spec.config.getCxxNamespace('c++')
  const type = new HybridObjectType(spec)
  const bridgeNames = getHybridObjectBridgeNames(type)
  const baseHybridObjects = type.baseTypes.map((base) => ({
    name: getHybridObjectName(base.hybridObjectName),
    type: base,
  }))
  const baseHybridObject = baseHybridObjects[0]
  const hasBase = baseHybridObjects.length > 0
  let prototypeBase: string
  if (baseHybridObject != null) {
    prototypeBase = baseHybridObject.name.HybridTSpecSwift
  } else {
    prototypeBase = 'HybridObject'
  }
  let swiftImplementationType: string
  let swiftImplementationAssignment: string
  if (spec.implementation != null) {
    const implementationName = `${spec.implementation.module}.${spec.implementation.className}`
    swiftImplementationType = getSwiftHybridImplementationName(spec)
    swiftImplementationAssignment = `
guard let implementation = implementation as? ${swiftImplementationType} else {
  preconditionFailure("${spec.name} selects ${implementationName} as its Swift implementation. Every instance must inherit ${implementationName}.")
}
self.__implementation = implementation
`.trim()
  } else {
    swiftImplementationType = `any ${hybridObjectNames.HybridTSpec}`
    swiftImplementationAssignment = 'self.__implementation = implementation'
  }
  const cppFinality = spec.isFinal ? ' final' : ''
  const swiftClassDeclaration = spec.isFinal ? 'public final class' : 'open class'
  const cppHeaderDeclarations: string[] = []
  const cppMethodImplementations: string[] = []
  const swiftMethodImplementations: string[] = []
  const swiftRequiredImports: SourceImport[] = []
  const cppMethodRegistrations: string[] = []
  const callableGroups: {
    name: string
    callables: (SwiftInstanceMethod | SwiftStaticMethod | SwiftConstructor)[]
  }[] = []
  const properties: SwiftInstanceMethod[] = []
  for (const property of spec.properties) {
    properties.push(
      new SwiftInstanceMethod({
        method: property.cppGetter,
        accessor: { kind: 'getter', name: property.name },
      })
    )
    if (property.cppSetter != null) {
      properties.push(
        new SwiftInstanceMethod({
          method: property.cppSetter,
          accessor: { kind: 'setter', name: property.name },
        })
      )
    }
  }
  callableGroups.push({ name: 'Properties', callables: properties })
  callableGroups.push({
    name: 'Methods',
    callables: spec.methods.map(
      (method) => new SwiftInstanceMethod({ method: method })
    ),
  })
  if (spec.constructor != null) {
    callableGroups.push({
      name: 'Constructor',
      callables: [
        new SwiftConstructor({ spec: spec, constructor: spec.constructor }),
      ],
    })
  }
  if (spec.staticMethods.length > 0) {
    callableGroups.push({
      name: 'Static methods',
      callables: spec.staticMethods.map(
        (method) => new SwiftStaticMethod({ spec: spec, method: method })
      ),
    })
  }

  for (const group of callableGroups) {
    const comment = `// ${group.name}`
    cppHeaderDeclarations.push(comment)
    cppMethodImplementations.push(comment)
    swiftMethodImplementations.push(comment)
    const bridges = group.callables.map((callable) =>
      callable.createBridge(hybridObjectNames.HybridTSpecSwift)
    )
    const cppMethods = bridges.flatMap((bridge) => bridge.cppMethods)
    const swiftMethods = bridges.map((bridge) => bridge.swiftMethod)
    for (const { method, body } of cppMethods) {
      cppHeaderDeclarations.push(method.getDeclaration('c++'))
      cppMethodImplementations.push(
        method.getDefinition('c++', {
          placement: 'out-of-class',
          className: hybridObjectNames.HybridTSpecSwift,
          body: body,
        })
      )
    }
    for (const { method, body } of swiftMethods) {
      swiftMethodImplementations.push(
        method.getDefinition('swift', { body: body })
      )
    }
    swiftRequiredImports.push(
      ...bridges.flatMap((bridge) => bridge.swiftImports)
    )
    cppMethodRegistrations.push(
      ...bridges.flatMap((bridge) => bridge.cppRegistrations)
    )
  }

  const swiftBaseOverrides = baseHybridObjects.map((base) =>
    `
public override func getCxxPart() -> bridge.${getHybridObjectBridgeNames(base.type).strong} {
  let own: bridge.${bridgeNames.strong} = getCxxPart()
  return bridge.upcast_${spec.name}_to_${base.type.hybridObjectName}(own)
}
`.trim()
  )
  const swiftImports = getImportsCode([
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'internal' },
    { language: 'swift', name: 'CxxStdlib', access: 'internal' },
    { language: 'swift', name: `${swiftModuleName}AppleCxx`, access: 'public' },
    ...getSwiftImports(type.baseTypes, 'public'),
    ...getSwiftImports(
      [...spec.methods, ...spec.properties, ...spec.staticMethods],
      'internal'
    ),
    ...(spec.constructor?.getRequiredImports('swift') ?? []),
    ...swiftRequiredImports,
  ])
  const swiftCode = `
${createFileMetadataString(`${hybridObjectNames.HybridTSpecCxx}.swift`)}
${swiftImports}

/**
 * A class implementation that bridges ${hybridObjectNames.HybridTSpec} over to C++.
 * In C++, we cannot use Swift protocols - so we need to wrap it in a class to make it strongly defined.
 */
@_expose(Cxx)
${swiftClassDeclaration} ${hybridObjectNames.HybridTSpecCxx}${hasBase ? `: ${baseHybridObjects[0]!.name.HybridTSpecCxx}` : ''} {
  /**
   * The Swift <> C++ bridge's namespace (\`${spec.config.getSwiftBridgeNamespace('c++')}\`)
   * from \`${swiftModuleName}-Swift-Cxx-Bridge.hpp\`.
   * This contains specialized C++ templates, and C++ helper functions that can be accessed from Swift.
   */
  public typealias bridge = ${spec.config.getSwiftBridgeNamespace('swift')}

  /**
   * Holds the Swift implementation of \`${hybridObjectNames.HybridTSpec}\`.
   */
  private let __implementation: ${swiftImplementationType}

  /**
   * Holds a weak pointer to the C++ class that wraps the Swift class.
   */
  private var __cxxPart: bridge.${bridgeNames.weak} = .init()

  /**
   * Create a new \`${hybridObjectNames.HybridTSpecCxx}\` that wraps the given \`${hybridObjectNames.HybridTSpec}\`.
   */
  public init(_ implementation: any ${hybridObjectNames.HybridTSpec}) {
    ${indent(swiftImplementationAssignment, '    ')}
    ${hasBase ? 'super.init(implementation)' : ''}
  }

  /**
   * Get the actual \`${hybridObjectNames.HybridTSpec}\` instance this class wraps.
   */
  @inline(__always)
  public func get${hybridObjectNames.HybridTSpec}() -> any ${hybridObjectNames.HybridTSpec} {
    return __implementation
  }

  /**
   * Casts this instance to a retained unsafe raw pointer.
   * This acquires one additional strong reference on the object!
   */
  public ${hasBase ? 'override ' : ''}func toUnsafe() -> UnsafeMutableRawPointer {
    return Unmanaged.passRetained(self).toOpaque()
  }

  /**
   * Casts an unsafe pointer to a \`${hybridObjectNames.HybridTSpecCxx}\`.
   * The pointer has to be a retained opaque \`Unmanaged<${hybridObjectNames.HybridTSpecCxx}>\`.
   * This removes one strong reference from the object!
   */
  public ${hasBase ? 'override ' : ''}class func fromUnsafe(pointer: UnsafeMutableRawPointer) -> ${hybridObjectNames.HybridTSpecCxx} {
    return Unmanaged<${hybridObjectNames.HybridTSpecCxx}>.fromOpaque(pointer).takeRetainedValue()
  }

  /**
   * Gets (or creates) the C++ part of this Hybrid Object.
   * The C++ part is a \`${type.getCode('c++', { context: 'value' })}\`.
   */
  public func getCxxPart() -> bridge.${bridgeNames.strong} {
    let cached = __cxxPart.lock()
    if cached.use_count() > 0 {
      return cached
    }
    let value = bridge.${bridgeNames.create}(self.toUnsafe())
    __cxxPart = bridge.${bridgeNames.weakify}(value)
    return value
  }
  ${indent(swiftBaseOverrides.join('\n'), '  ')}

  // A static borrowing accessor lets C++ pass a const reference without copying it.
  // TODO: Remove this adapter and call the instance method directly once
  // https://github.com/swiftlang/swift/pull/92862 is merged and supported by our Swift toolchain.
  @_spi(NitroCxx)
  public static func getCxxPart(_ value: borrowing ${hybridObjectNames.HybridTSpecCxx}) -> bridge.${bridgeNames.strong} {
    return value.getCxxPart()
  }

  /**
   * Get the memory size of the Swift class (plus size of any other allocations)
   * so the JS VM can properly track it and garbage-collect the JS object if needed.
   */
  @inline(__always)
  public ${hasBase ? 'override ' : ''}var memorySize: Int {
    return MemoryHelper.getSizeOf(__implementation) + __implementation.memorySize
  }

  /**
   * Compares this object with the given [other] object for reference equality.
   */
  @inline(__always)
  public func equals(other: ${hybridObjectNames.HybridTSpecCxx}) -> Bool {
    return __implementation === other.__implementation
  }

  /**
   * Call dispose() on the Swift class.
   * This _may_ be called manually from JS.
   */
  @inline(__always)
  public ${hasBase ? 'override ' : ''}func dispose() {
    __implementation.dispose()
  }

  /**
   * Call toString() on the Swift class.
   */
  @inline(__always)
  public ${hasBase ? 'override ' : ''}func toString() -> String {
    return __implementation.toString()
  }

  ${indent(swiftMethodImplementations.join('\n\n'), '  ')}
}
`.trim()
  const cppBaseClasses = [
    `public virtual ${hybridObjectNames.HybridTSpec}`,
    ...baseHybridObjects.map(
      (b) => `public virtual ${b.name.HybridTSpecSwift}`
    ),
  ]
  const cppConstructorInitializers = [
    ...baseHybridObjects.map((b) => `${b.name.HybridTSpecSwift}(swiftPart)`),
    '_swiftPart(swiftPart)',
  ]
  const cppClassDeclaration = `
/**
 * The C++ part of ${hybridObjectNames.HybridTSpecCxx}.swift.
 *
 * ${hybridObjectNames.HybridTSpecSwift} accesses the concrete Swift wrapper and registers
 * its Swift signatures for JS. The base spec keeps the public C++ signatures.
 *
 * Once Swift can inherit from C++ classes, the Swift implementation could
 * inherit ${hybridObjectNames.HybridTSpec} directly to simplify this structure.
 */
class ${hybridObjectNames.HybridTSpecSwift}${cppFinality} : ${cppBaseClasses.join(', ')} {
public:
  struct HybridPrototype : ${prototypeBase}::HybridPrototype {
    static const std::shared_ptr<const Prototype>& get();
  };

public:
  // Constructor from a Swift instance
  explicit ${hybridObjectNames.HybridTSpecSwift}(const ${swiftModuleName}::${hybridObjectNames.HybridTSpecCxx}& swiftPart):
    ${indent(cppConstructorInitializers.join(',\n'), '    ')} { }

public:
  // Get the Swift part
  ${swiftModuleName}::${hybridObjectNames.HybridTSpecCxx}& getSwiftPart() noexcept {
    return _swiftPart;
  }

  // HybridObject overrides
  size_t getExternalMemorySize() noexcept override {
    return _swiftPart.getMemorySize();
  }
  bool equals(const std::shared_ptr<HybridObject>& other) override {
    auto value = std::dynamic_pointer_cast<${hybridObjectNames.HybridTSpecSwift}>(other);
    return value && _swiftPart.equals(value->_swiftPart);
  }
  void dispose() override {
    _swiftPart.dispose();
  }
  std::string toString() override;

  ${indent(cppHeaderDeclarations.join('\n'), '  ')}

protected:
  const std::shared_ptr<const Prototype>& getHybridPrototype() override {
    return HybridPrototype::get();
  }

private:
  ${swiftModuleName}::${hybridObjectNames.HybridTSpecCxx} _swiftPart;
};
`.trim()
  const cppImports = getImportsCode(
    [
      ...spec.staticMethods.flatMap((method) =>
        method.getRequiredImports('c++')
      ),
      ...(spec.constructor?.getRequiredImports('c++') ?? []),
      {
        language: 'c++',
        declaration: {
          name: 'NitroModulesCxx/Prototype.hpp',
          space: 'system',
        },
      },
    ],
    'implementation'
  )
  const cppHeaderCode = `
${createFileMetadataString(`${hybridObjectNames.HybridTSpecSwift}.hpp`)}

#pragma once

${cppImports}
#include "${hybridObjectNames.HybridTSpec}.hpp"
${baseHybridObjects.map((b) => `#include "${b.name.HybridTSpecSwift}.hpp"`).join('\n')}

// This implementation header is consumed only by C++ translation units.
#include "${getUmbrellaHeaderName()}"

namespace ${cppNamespace} {

  ${indent(cppClassDeclaration, '  ')}

} // namespace ${cppNamespace}
`.trim()
  const cppClassImplementation = `
std::string ${hybridObjectNames.HybridTSpecSwift}::toString() {
  return SwiftConverter<std::string, swift::String>::fromSwift(_swiftPart.toString());
}

${cppMethodImplementations.join('\n\n')}

const std::shared_ptr<const Prototype>& ${hybridObjectNames.HybridTSpecSwift}::HybridPrototype::get() {
  static const auto prototype = Prototype::create<${hybridObjectNames.HybridTSpecSwift}>(
    "${spec.name}",
    ${prototypeBase}::HybridPrototype::get(),
    [](Prototype& prototype) {
      ${indent(cppMethodRegistrations.join('\n'), '      ')}
    }
  );
  return prototype;
}

`.trim()
  const cppImplementationCode = `
${createFileMetadataString(`${hybridObjectNames.HybridTSpecSwift}.cpp`)}

#include "${hybridObjectNames.HybridTSpecSwift}.hpp"
#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <NitroModulesSwiftBridge/SwiftResult.hpp>
#include <optional>

namespace ${cppNamespace} {

  ${indent(cppClassImplementation, '  ')}

} // namespace ${cppNamespace}
`.trim()
  return [
    {
      name: `${hybridObjectNames.HybridTSpecCxx}.swift`,
      content: swiftCode,
      language: 'swift',
      platform: 'ios',
      subdirectory: [],
    },
    {
      name: `${hybridObjectNames.HybridTSpecSwift}.hpp`,
      content: cppHeaderCode,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
    },
    {
      name: `${hybridObjectNames.HybridTSpecSwift}.cpp`,
      content: cppImplementationCode,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
    },
  ]
}
