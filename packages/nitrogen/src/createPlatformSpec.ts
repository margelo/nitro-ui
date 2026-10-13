import { Node, Scope, Type } from 'ts-morph'
import type { SourceFile } from './syntax/SourceFile.js'
import { createCppHybridObject } from './syntax/c++/CppHybridObject.js'
import {
  isAnyHybridSubclass,
  type Language,
} from './getPlatformSpecs.js'
import type { HybridObjectSpec } from './syntax/HybridObjectSpec.js'
import { Property } from './syntax/Property.js'
import { Method } from './syntax/Method.js'
import { createSwiftHybridObject } from './syntax/swift/SwiftHybridObject.js'
import { createKotlinHybridObject } from './syntax/kotlin/KotlinHybridObject.js'
import { createType } from './syntax/createType.js'
import { Parameter } from './syntax/Parameter.js'
import {
  getDirectBaseTypes,
  getHybridObjectNitroModuleConfig,
} from './utils.js'
import { NitroConfig } from './config/NitroConfig.js'
import { isMemberOverridingFromBase } from './syntax/isMemberOverridingFromBase.js'

export function generatePlatformFiles(
  hybridType: Type,
  language: Language
): { spec: HybridObjectSpec; files: SourceFile[] } {
  const spec = getHybridObjectSpec(hybridType, language)

  // TODO: We currently just call this so the HybridObject itself is a "known type".
  // This causes the Swift Umbrella header to properly forward-declare it.
  // Without this, only Hybrid Objects that are actually used in public APIs will be forward-declared.
  createType(language, hybridType, false)

  switch (language) {
    case 'c++':
      return { spec, files: generateCppFiles(spec) }
    case 'swift':
      return { spec, files: generateSwiftFiles(spec) }
    case 'kotlin':
      return { spec, files: generateKotlinFiles(spec) }
    default:
      throw new Error(`Language "${language}" is not supported!`)
  }
}

function getHybridObjectSpec(
  type: Type,
  language: Language
): HybridObjectSpec {
  const config = getHybridObjectNitroModuleConfig(type) ?? NitroConfig.current

  const symbol = type.getSymbolOrThrow()
  const name = symbol.getEscapedName()
  const typeDeclarations = symbol.getDeclarations()
  if (typeDeclarations.length > 1) {
    throw new Error(
      `${name}: HybridObject declaration merging is not supported. Declare all native members in a single class.`
    )
  }
  const declaration = typeDeclarations.at(0)
  if (!Node.isClassDeclaration(declaration)) {
    throw new Error(`${name}: HybridObject specs must be declared as classes.`)
  }
  const sourceFile = declaration.getSourceFile()
  const expectedSyntax = `Use \`export declare class ${name}\` in a .nitro.d.ts spec.`
  if (!sourceFile.getBaseName().endsWith('.nitro.d.ts')) {
    throw new Error(
      `${name}: HybridObject classes must be declared in a .nitro.d.ts file. ${expectedSyntax}`
    )
  }
  if (!declaration.isAmbient()) {
    throw new Error(
      `${name}: HybridObject classes must be ambient. ${expectedSyntax}`
    )
  }
  if (!declaration.hasExportKeyword() || declaration.isDefaultExport()) {
    throw new Error(
      `${name}: HybridObject classes must be named exports. ${expectedSyntax}`
    )
  }
  if (declaration.getConstructors().length > 0) {
    throw new Error(
      `${name}: HybridObject constructors are not supported yet. Omit the constructor and create instances natively.`
    )
  }
  for (const member of declaration.getStaticMembers()) {
    throw new Error(
      `${name}.${member.getName()}: Static HybridObject members are not supported yet. Use an instance member for now.`
    )
  }

  const properties: Property[] = []
  const methods: Method[] = []
  for (const member of declaration.getInstanceMembers()) {
    let scope: Scope | undefined
    if (Node.isPrivateIdentifier(member.getNameNode())) {
      scope = Scope.Private
    } else {
      scope = member.getScope()
    }
    if (scope !== Scope.Public) {
      throw new Error(
        `${name}: HybridObject members must be public, but ${member.getName()} is ${scope}! Keep implementation details in the native class.`
      )
    }
    const memberSymbol = member.getSymbolOrThrow()
    const memberName = memberSymbol.getName()
    if (memberSymbol.getDeclarations().length > 1) {
      throw new Error(
        `${name}: Function overloading is not supported, but ${memberName} is declared multiple times!`
      )
    }
    if (Node.isPropertyDeclaration(member)) {
      const memberType = member.getType()
      const isOptional =
        memberSymbol.isOptional() ||
        memberType.getUnionTypes().some((type) => type.isUndefined())
      const propType = createType(
        language,
        memberType,
        isOptional,
        member.getTypeNode()
      )
      properties.push(
        new Property(memberName, propType, member.isReadonly())
      )
    } else if (Node.isMethodDeclaration(member)) {
      const returnType = member.getReturnType()
      const isOptional = returnType
        .getUnionTypes()
        .some((type) => type.isUndefined())
      const methodReturnType = createType(
        language,
        returnType,
        isOptional,
        member.getReturnTypeNode()
      )
      const parameters = member
        .getParameters()
        .map((parameter) => new Parameter(parameter, language))
      methods.push(
        new Method(memberName, methodReturnType, parameters)
      )
    } else {
      throw new Error(
        `${name}: Property "${memberName}" is neither a property, nor a method!`
      )
    }
  }

  const bases = getDirectBaseTypes(type)
    .filter((t) => isAnyHybridSubclass(t))
    .map((baseType) => getHybridObjectSpec(baseType, language))

  const spec: HybridObjectSpec = {
    language: language,
    name: name,
    properties: properties,
    methods: methods,
    baseTypes: bases,
    config: config,
  }

  for (const member of [...properties, ...methods]) {
    const isOverridingBaseMember = isMemberOverridingFromBase(
      member.name,
      spec,
      language
    )
    if (isOverridingBaseMember) {
      throw new Error(
        `\`${name}.${member.name}\` is overriding a member of one of it's base classes. ` +
          `This is unsupported, override on the native side instead!`
      )
    }
  }

  return spec
}

function generateCppFiles(spec: HybridObjectSpec): SourceFile[] {
  const cppFiles = createCppHybridObject(spec)
  return cppFiles
}

function generateSwiftFiles(spec: HybridObjectSpec): SourceFile[] {
  // 1. Always generate a C++ spec for the shared layer and type declarations (enums, interfaces, ...)
  const cppFiles = generateCppFiles(spec)
  // 2. Generate Swift specific files and potentially a C++ binding layer
  const swiftFiles = createSwiftHybridObject(spec)
  return [...cppFiles, ...swiftFiles]
}

function generateKotlinFiles(spec: HybridObjectSpec): SourceFile[] {
  // 1. Always generate a C++ spec for the shared layer and type declarations (enums, interfaces, ...)
  const cppFiles = generateCppFiles(spec)
  // 2. Generate Kotlin specific files and potentially a C++ binding layer
  const kotlinFiles = createKotlinHybridObject(spec)
  return [...cppFiles, ...kotlinFiles]
}
