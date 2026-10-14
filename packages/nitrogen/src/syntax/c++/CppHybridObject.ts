import type { SourceFile, SourceImport } from '../SourceFile.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import { indent } from '../../utils.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { InstanceMethod } from '../InstanceMethod.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { getImportCode } from '../getImportCode.js'

export function createCppHybridObject(spec: HybridObjectSpec): SourceFile[] {
  if (spec.baseTypes.length > 1) {
    throw new Error(
      `${spec.name} cannot extend multiple HybridObjects. Use a single base class.`
    )
  }
  const baseSpec = spec.baseTypes[0]
  let prototypeBase: string
  if (baseSpec != null) {
    const baseName = getHybridObjectName(baseSpec.name).HybridTSpec
    if (baseSpec.config.isExternalConfig) {
      prototypeBase = baseSpec.config.getCxxNamespace('c++', baseName)
    } else {
      prototypeBase = baseName
    }
  } else {
    prototypeBase = 'HybridObject'
  }
  const members = [...spec.properties, ...spec.methods, ...spec.staticMethods]
  const extraFiles = members.flatMap((member) => member.getExtraFiles())
  const memberImports = members.flatMap((member) =>
    member.getRequiredImports('c++')
  )
  if (spec.constructor != null) {
    extraFiles.push(...spec.constructor.getExtraFiles())
    memberImports.push(...spec.constructor.getRequiredImports('c++'))
  }
  const declarationImports: SourceImport[] = [
    {
      language: 'c++',
      declaration: {
        name: 'NitroModulesCxx/HybridObject.hpp',
        space: 'system',
      },
    },
    {
      language: 'c++',
      declaration: {
        name: 'NitroModulesCxx/Prototype.hpp',
        space: 'system',
      },
    },
    ...memberImports,
    ...spec.baseTypes.map(
      (base): SourceImport => ({
        language: 'c++',
        declaration: new HybridObjectType(base).getCppHeader(),
      })
    ),
  ]
  const cppDeclarationIncludes = declarationImports
    .map((i) => getImportCode(i, 'declaration'))
    .filter(isNotDuplicate)
  const cxxNamespace = spec.config.getCxxNamespace('c++')
  const name = getHybridObjectName(spec.name)
  const cppImplementationIncludes = [
    `#include "${name.HybridTSpec}.hpp"`,
    ...memberImports.map((i) => getImportCode(i, 'implementation')),
  ].filter(isNotDuplicate)

  const properties = spec.properties.map((p) =>
    p.getCode('c++', { virtual: true })
  )
  const abstractMethods = spec.methods.map(
    (method) =>
      new InstanceMethod(method.name, method.returnType, method.parameters, {
        pureVirtual: true,
      })
  )
  const methods = abstractMethods.map((method) => method.getDeclaration('c++'))

  const bases = ['public virtual HybridObject']
  for (const base of spec.baseTypes) {
    const baseName = getHybridObjectName(base.name).HybridTSpec
    const fullName = base.config.isExternalConfig
      ? base.config.getCxxNamespace('c++', baseName)
      : baseName
    bases.push(`public virtual ${fullName}`)
  }

  // Generate the full header / code
  const cppHeaderCode = `
${createFileMetadataString(`${name.HybridTSpec}.hpp`)}

#pragma once

${cppDeclarationIncludes.join('\n')}

namespace ${cxxNamespace} {

  using namespace margelo::nitro;

  /**
   * An abstract base class for \`${spec.name}\`
   * Inherit this class to create instances of \`${name.HybridTSpec}\` in C++.
   * You must explicitly call \`HybridObject\`'s constructor yourself, because it is virtual.
   * @example
   * \`\`\`cpp
   * class ${name.HybridT} : public ${name.HybridTSpec} {
   * public:
   *   ${name.HybridT}(...): HybridObject(TAG) { ... }
   *   // ...
   * };
   * \`\`\`
   */
  class ${name.HybridTSpec} : ${bases.join(', ')} {
    public:
      struct HybridPrototype : ${prototypeBase}::HybridPrototype {
        static const std::shared_ptr<const Prototype>& get();
      };

    public:
      // Constructor
      explicit ${name.HybridTSpec}(): HybridObject(TAG) { }

      // Destructor
      ~${name.HybridTSpec}() override = default;

    public:
      // Properties
      ${indent(properties.join('\n'), '      ')}

    public:
      // Methods
      ${indent(methods.join('\n'), '      ')}

    protected:
      // Hybrid Setup
      const std::shared_ptr<const Prototype>& getHybridPrototype() override {
        return HybridPrototype::get();
      }

    protected:
      // Tag for logging
      static constexpr auto TAG = "${spec.name}";
  };

} // namespace ${cxxNamespace}
    `

  // Each C++ method needs to be registered in the HybridObject - that's getters, setters and normal methods.
  const registrations: string[] = []
  for (const property of spec.properties) {
    const getterMethod = property.getGetterName('other')
    const setterMethod = property.getSetterName('other')
    // getter
    registrations.push(
      `prototype.registerHybridGetter("${property.name}", &${name.HybridTSpec}::${getterMethod});`
    )
    if (!property.isReadonly) {
      // setter
      registrations.push(
        `prototype.registerHybridSetter("${property.name}", &${name.HybridTSpec}::${setterMethod});`
      )
    }
  }
  for (const method of spec.methods) {
    // method
    registrations.push(
      `prototype.registerHybridMethod("${method.name}", &${name.HybridTSpec}::${method.name});`
    )
  }

  const cppBodyCode = `
${createFileMetadataString(`${name.HybridTSpec}.cpp`)}

${cppImplementationIncludes.join('\n')}

namespace ${cxxNamespace} {

  const std::shared_ptr<const Prototype>& ${name.HybridTSpec}::HybridPrototype::get() {
    static const auto prototype = Prototype::create<${name.HybridTSpec}>(
      ${prototypeBase}::HybridPrototype::get(),
      [](Prototype& prototype) {
        ${indent(registrations.join('\n'), '        ')}
      }
    );
    return prototype;
  }

} // namespace ${cxxNamespace}
    `

  const files: SourceFile[] = []
  files.push({
    content: cppHeaderCode,
    name: `${name.HybridTSpec}.hpp`,
    subdirectory: [],
    language: 'c++',
    platform: 'shared',
  })
  files.push({
    content: cppBodyCode,
    name: `${name.HybridTSpec}.cpp`,
    subdirectory: [],
    language: 'c++',
    platform: 'shared',
  })
  files.push(...extraFiles)
  return files
}
