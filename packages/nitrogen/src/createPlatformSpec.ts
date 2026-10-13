import { Node, Scope, SyntaxKind, Type } from 'ts-morph'
import type { SourceFile } from './syntax/SourceFile.js'
import { createCppHybridObject } from './syntax/c++/CppHybridObject.js'
import {
  isSomeHybridObject,
  type Platform,
  type HybridObjectPlatformOptions,
  getHybridObjectPlatformsForType,
} from './getPlatformSpecs.js'
import type { HybridObjectSpec } from './syntax/HybridObjectSpec.js'
import { Property } from './syntax/Property.js'
import { Method } from './syntax/Method.js'
import { createSwiftHybridObject } from './syntax/swift/SwiftHybridObject.js'
import { createSwiftHybridClass } from './syntax/swift/SwiftHybridClass.js'
import { createSwiftHybridImplementation } from './syntax/swift/SwiftHybridImplementation.js'
import { createKotlinHybridObject } from './syntax/kotlin/KotlinHybridObject.js'
import { createType } from './syntax/createType.js'
import { Parameter } from './syntax/Parameter.js'
import {
  getDirectBaseTypes,
  getHybridObjectNitroModuleConfig,
} from './utils.js'
import { NitroConfig } from './config/NitroConfig.js'
import { isMemberOverridingFromBase } from './syntax/isMemberOverridingFromBase.js'

const reservedStaticNames = new Set([
  'constructor',
  'prototype',
  'name',
  'length',
  'caller',
  'arguments',
])

export function generatePlatformFiles(
  hybridType: Type,
  platform: Platform,
  options: HybridObjectPlatformOptions
): { spec: HybridObjectSpec; files: SourceFile[] } {
  const spec = getHybridObjectSpec(hybridType, platform, options)
  const language = options.language

  // TODO: We currently just call this so the HybridObject itself is a "known type".
  // This causes the Swift Umbrella header to properly forward-declare it.
  // Without this, only Hybrid Objects that are actually used in public APIs will be forward-declared.
  createType(language, hybridType, false)

  switch (spec.language) {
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
  platform: Platform,
  options: HybridObjectPlatformOptions
): HybridObjectSpec {
  const language = options.language
  const config = getHybridObjectNitroModuleConfig(type) ?? NitroConfig.current

  const symbol = type.getSymbolOrThrow()
  const name = symbol.getEscapedName()
  const typeDeclarations = symbol.getDeclarations()
  if (typeDeclarations.length > 1) {
    throw new Error(
      `${name}: HybridObject declaration merging is not supported. Declare all native members in a single class.`
    )
  }
  let constructorParameters: Parameter[] | undefined
  let hasExplicitConstructor = false
  const staticMethods: Method[] = []
  const staticMethodNames = new Set<string>()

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
  const constructors = declaration.getConstructors()
  if (constructors.length > 1) {
    throw new Error(
      `${name}: Constructor overloads are not supported. Declare a single public constructor to enable JavaScript construction, or omit the constructor for objects created natively.`
    )
  }
  const constructor = constructors.at(0)
  hasExplicitConstructor = constructor != null
  if (constructor?.hasModifier(SyntaxKind.StaticKeyword)) {
    throw new Error(
      `${name}.constructor: Constructors cannot be static. Declare a public constructor or choose another static method name.`
    )
  }
  if (constructor?.getScope() === Scope.Public) {
    if (options.implementation == null) {
      throw new Error(
        `${name}: A public constructor requires an implementation class on ${platform}. Add implementation to the ${platform} platform options.`
      )
    }
    if (declaration.isAbstract()) {
      throw new Error(
        `${name}: Abstract HybridObject classes must use a protected constructor.`
      )
    }
    constructorParameters = constructor.getParameters().map((parameter) => {
      if (parameter.isRestParameter()) {
        throw new Error(
          `${name}: Rest constructor parameters are not supported. Pass an array instead.`
        )
      }
      return new Parameter(parameter, language)
    })
  }
  for (const member of declaration.getStaticMembers()) {
    if (!Node.isMethodDeclaration(member)) {
      throw new Error(
        `${name}.${member.getName()}: Static properties and accessors are not supported. Declare a static method instead.`
      )
    }
    let scope = member.getScope()
    if (Node.isPrivateIdentifier(member.getNameNode())) {
      scope = Scope.Private
    }
    if (scope !== Scope.Public) {
      throw new Error(
        `${name}: HybridObject members must be public, but ${member.getName()} is ${scope}! Keep implementation details in the native class.`
      )
    }
    if (Node.isComputedPropertyName(member.getNameNode())) {
      throw new Error(
        `${name}.${member.getName()}: Computed static method names and symbols are not supported.`
      )
    }
    if (options.implementation == null) {
      throw new Error(
        `${name}.${member.getName()}: Static methods require an implementation class on ${platform}. Add implementation to the ${platform} platform options.`
      )
    }
    const methodName = member.getSymbolOrThrow().getName()
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(methodName)) {
      throw new Error(
        `${name}.${methodName}: Static methods must use a native identifier name. Computed names and symbols are not supported.`
      )
    }
    if (reservedStaticNames.has(methodName)) {
      throw new Error(
        `${name}.${methodName}: This name is reserved by JavaScript class functions. Choose another static method name.`
      )
    }
    if (staticMethodNames.has(methodName)) {
      throw new Error(
        `${name}: Function overloading is not supported, but ${methodName} is declared multiple times!`
      )
    }
    staticMethodNames.add(methodName)
    if (
      member
        .getParameters()
        .some((parameter) => parameter.isRestParameter())
    ) {
      throw new Error(
        `${name}.${methodName}: Rest parameters are not supported. Pass an array instead.`
      )
    }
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
    staticMethods.push(
      new Method(methodName, methodReturnType, parameters, 'static')
    )
  }

  switch (language) {
    case 'swift': {
      if (staticMethodNames.has('bridge')) {
        throw new Error(
          `${name}.bridge: This static method name is reserved by the generated Swift class bridge. Choose another static method name.`
        )
      }
      const classMethodNames = new Set(staticMethodNames)
      if (constructorParameters != null) classMethodNames.add('constructor')
      for (const methodName of classMethodNames) {
        const bridgeMethodName = `${methodName}_Swift`
        if (classMethodNames.has(bridgeMethodName)) {
          throw new Error(
            `${name}.${bridgeMethodName}: This static method name conflicts with the generated Swift bridge for ${methodName}. Choose another static method name.`
          )
        }
      }
      break
    }
  }

  const properties: Property[] = []
  const methods: Method[] = []
  for (const member of declaration.getInstanceMembers()) {
    const scope = member.getScope()
    const isPrivate = Node.isPrivateIdentifier(member.getNameNode())
    if (scope !== Scope.Public || isPrivate) {
      throw new Error(
        `${name}.${member.getName()}: HybridObject members must be public.`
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
        new Method(memberName, methodReturnType, parameters, 'instance')
      )
    } else {
      throw new Error(
        `${name}: Property "${memberName}" is neither a property, nor a method!`
      )
    }
  }

  const bases = getDirectBaseTypes(type)
    .filter((t) => isSomeHybridObject(t))
    .map((baseType) => {
      const baseOptions = getHybridObjectPlatformsForType(baseType)[platform]
      if (baseOptions == null) {
        throw new Error(
          `${name}: Base ${baseType.getText()} does not support ${platform}.`
        )
      }
      const base = getHybridObjectSpec(baseType, platform, baseOptions)
      if (base.isFinal) {
        throw new Error(
          `${name}: Cannot extend ${base.name} on ${platform}. Use \`allowMultipleImplementations: true\` and \`allowInheritance: true\` on the base class to make it inheritable.`
        )
      }
      if (base.language !== language) {
        throw new Error(
          `${name}: Base ${base.name} uses ${base.language} on ${platform}, but this spec uses ${language}.`
        )
      }
      return base
    })

  if (
    !hasExplicitConstructor &&
    bases.some((base) => base.constructorParameters != null)
  ) {
    throw new Error(
      `${name}: The base class has a public constructor. Declare a public constructor with this class's implementation, or a protected constructor to disable JavaScript construction.`
    )
  }

  const spec: HybridObjectSpec = {
    ...options,
    isFinal: options.allowInheritance !== true,
    name: name,
    properties: properties,
    methods: methods,
    constructorParameters: constructorParameters,
    staticMethods: staticMethods,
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

function generateSwiftFiles(spec: HybridObjectSpec<'swift'>): SourceFile[] {
  // 1. Always generate a C++ spec for the shared layer and type declarations (enums, interfaces, ...)
  const cppFiles = generateCppFiles(spec)
  // 2. Generate Swift specific files and potentially a C++ binding layer
  const swiftFiles = createSwiftHybridObject(spec)
  const swiftImplementationFiles = createSwiftHybridImplementation(spec)
  const swiftClassFiles = createSwiftHybridClass({
    spec,
    constructorParameters: spec.constructorParameters,
    staticMethods: spec.staticMethods,
  })
  return [
    ...cppFiles,
    ...swiftFiles,
    ...swiftImplementationFiles,
    ...swiftClassFiles,
  ]
}

function generateKotlinFiles(spec: HybridObjectSpec): SourceFile[] {
  // 1. Always generate a C++ spec for the shared layer and type declarations (enums, interfaces, ...)
  const cppFiles = generateCppFiles(spec)
  // 2. Generate Kotlin specific files and potentially a C++ binding layer
  const kotlinFiles = createKotlinHybridObject(spec)
  return [...cppFiles, ...kotlinFiles]
}
