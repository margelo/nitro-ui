import type { SourceFile, SourceImport } from '../SourceFile.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import { indent } from '../../utils.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { InstanceMethod } from '../InstanceMethod.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { getImportCode, getImportsCode } from '../getImportCode.js'
import type { Platform } from '../../getPlatformSpecs.js'
import {
  createCppHybridClassBindings,
  type HybridClassBindings,
} from './CppHybridClassBindings.js'
import { createKotlinHybridClassBindings } from '../kotlin/KotlinHybridClassBindings.js'

export function createCppHybridObject(
  spec: HybridObjectSpec,
  platform: Platform
): SourceFile[] {
  if (spec.baseTypes.length > 1) {
    throw new Error(
      `${spec.name} cannot extend multiple HybridObjects. Use a single base class.`
    )
  }
  const baseSpec = spec.baseTypes[0]
  let hybridClassBase: string
  if (baseSpec != null) {
    const baseName = getHybridObjectName(baseSpec.name).HybridTSpec
    if (baseSpec.config.isExternalConfig) {
      hybridClassBase = baseSpec.config.getCxxNamespace('c++', baseName)
    } else {
      hybridClassBase = baseName
    }
  } else {
    hybridClassBase = 'HybridObject'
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
        name: 'NitroModulesCxx/HybridClass.hpp',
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
   * An abstract base class for \`${spec.name}\`.
   * C++ code can hold, call, pass and return any \`${spec.name}\` through this class.
   * On platforms where \`${spec.name}\` uses C++, inherit this class to implement it:
   * \`\`\`cpp
   * class ${name.HybridT} : public ${name.HybridTSpec} {
   * public:
   *   ${name.HybridT}(...) { ... }
   *   // ...
   * };
   * \`\`\`
   * On platforms where it uses Swift, only Swift can implement it, because the
   * Swift bridge defines \`Class::get()\`.
   */
  class ${name.HybridTSpec} : ${bases.join(', ')} {
    public:
      struct Class {
        using Base = ${hybridClassBase}::Class;
        static constexpr const char* name = "${spec.name}";
        static const std::shared_ptr<const HybridClass>& get();
      };

    public:
      // Constructor
      ${name.HybridTSpec}() = default;

      // Destructor
      ~${name.HybridTSpec}() override;

    public:
      // Properties
      ${indent(properties.join('\n'), '      ')}

    public:
      // Methods
      ${indent(methods.join('\n'), '      ')}

    protected:
      // Hybrid Setup
      const std::shared_ptr<const HybridClass>& getHybridClass() override {
        return Class::get();
      }
  };

} // namespace ${cxxNamespace}
`.trim()

  const cppBodyCode = `
${createFileMetadataString(`${name.HybridTSpec}.cpp`)}

#include "${name.HybridTSpec}.hpp"

namespace ${cxxNamespace} {

  ${name.HybridTSpec}::~${name.HybridTSpec}() = default;

} // namespace ${cxxNamespace}
`.trim()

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
  let bindings: HybridClassBindings | undefined
  switch (spec.language) {
    case 'c++':
      bindings = createCppHybridClassBindings(spec)
      break
    case 'kotlin':
      bindings = createKotlinHybridClassBindings(spec)
      break
    case 'swift':
      // The Swift bridge defines Class::get() with its Swift entry points,
      // constructor and static methods. Swift specs have no C++ implementations.
      bindings = undefined
      break
  }
  if (bindings != null) {
    files.push(
      createCppHybridClassFile({
        spec: spec,
        platform: platform,
        bindings: bindings,
        memberImports: memberImports,
      })
    )
  }
  files.push(...extraFiles)
  return files
}

interface CppHybridClassFileOptions {
  spec: HybridObjectSpec
  platform: Platform
  bindings: HybridClassBindings
  memberImports: SourceImport[]
}

/**
 * Defines the spec's `Class::get()` with bindings to its C++ virtual methods,
 * plus the platform's constructor and static methods.
 */
function createCppHybridClassFile({
  spec,
  platform,
  bindings,
  memberImports,
}: CppHybridClassFileOptions): SourceFile {
  const cxxNamespace = spec.config.getCxxNamespace('c++')
  const name = getHybridObjectName(spec.name)
  const cppClassIncludes = getImportsCode(bindings.imports, 'implementation')
  const cppImplementationIncludes = [
    `#include "${name.HybridTSpec}.hpp"`,
    ...memberImports.map((i) => getImportCode(i, 'implementation')),
  ].filter(isNotDuplicate)

  // Each C++ method needs to be registered in the HybridObject - that's getters, setters and normal methods.
  const registrations: string[] = []
  for (const property of spec.properties) {
    const getterMethod = property.getGetterName('other')
    const setterMethod = property.getSetterName('other')
    // getter
    const getterRegistration = `
clazz.registerHybridGetter("${property.name}", &${name.HybridTSpec}::${getterMethod});
`.trim()
    registrations.push(getterRegistration)
    if (!property.isReadonly) {
      // setter
      const setterRegistration = `
clazz.registerHybridSetter("${property.name}", &${name.HybridTSpec}::${setterMethod});
`.trim()
      registrations.push(setterRegistration)
    }
  }
  for (const method of spec.methods) {
    // method
    const methodRegistration = `
clazz.registerHybridMethod("${method.name}", &${name.HybridTSpec}::${method.name});
`.trim()
    registrations.push(methodRegistration)
  }

  registrations.push(...bindings.registrations)
  const hybridClassFileName = `${name.HybridTSpec}Class.cpp`
  const cppHybridClassCode = `
${createFileMetadataString(hybridClassFileName)}

${cppImplementationIncludes.join('\n')}
${cppClassIncludes}

namespace ${cxxNamespace} {

  ${indent(bindings.definitions.join('\n\n'), '  ')}

  const std::shared_ptr<const HybridClass>& ${name.HybridTSpec}::Class::get() {
    static const auto hybridClass = HybridClass::create<Class>([](HybridClass& clazz) {
      ${indent(registrations.join('\n'), '      ')}
    });
    return hybridClass;
  }

} // namespace ${cxxNamespace}
`.trim()

  return {
    content: cppHybridClassCode,
    name: hybridClassFileName,
    subdirectory: [],
    language: 'c++',
    platform: platform,
  }
}
