import type {
  ClassDeclaration,
  ExpressionWithTypeArguments,
  Type,
} from 'ts-morph'
import { Node } from 'ts-morph'
import { z } from 'zod'
import { getDirectBaseTypes } from './utils.js'
import {
  belongsToNitroModules,
  getHybridObjectDecoratorOptions,
} from './getHybridObjectDecoratorOptions.js'

export type Platform = 'ios' | 'android'
const languageSchema = z.enum(['c++', 'swift', 'kotlin'])
export type Language = z.infer<typeof languageSchema>

const nativeNameSchema = z.string().min(1)
const swiftImplementationSchema = z.strictObject({
  module: nativeNameSchema,
  className: nativeNameSchema,
})
const cppIncludeSchema = z.string().refine(
  (include) => {
    const isSystem = include.startsWith('<') && include.endsWith('>')
    const isLocal = include.startsWith('"') && include.endsWith('"')
    const name = include.slice(1, -1)
    return (
      (isSystem || isLocal) &&
      name.length > 0 &&
      !['<', '>', '"', '\r', '\n'].some((character) => name.includes(character))
    )
  },
  'Use a complete C++ include, such as <Library/HybridPhoto.hpp> or "HybridPhoto.hpp".'
)
const cppImplementationSchema = z.strictObject({
  namespace: z.array(nativeNameSchema),
  include: cppIncludeSchema,
  className: nativeNameSchema,
})
const kotlinImplementationSchema = z.strictObject({
  package: z.array(nativeNameSchema).min(1),
  className: nativeNameSchema,
})

const commonPlatformOptions = {
  allowInheritance: z.boolean().default(false),
}
const multipleImplementationOptions = {
  ...commonPlatformOptions,
  allowMultipleImplementations: z.literal(true),
  implementation: z.never().optional(),
}
const platformOptionsSchema = z.union([
  z.strictObject({
    ...commonPlatformOptions,
    language: z.literal('swift'),
    implementation: swiftImplementationSchema,
    allowMultipleImplementations: z.never().optional(),
  }),
  z.strictObject({
    ...commonPlatformOptions,
    language: z.literal('c++'),
    implementation: cppImplementationSchema,
    allowMultipleImplementations: z.never().optional(),
  }),
  z.strictObject({
    ...commonPlatformOptions,
    language: z.literal('kotlin'),
    implementation: kotlinImplementationSchema,
    allowMultipleImplementations: z.never().optional(),
  }),
  z.strictObject({
    ...multipleImplementationOptions,
    language: z.literal('swift'),
  }),
  z.strictObject({
    ...multipleImplementationOptions,
    language: z.literal('c++'),
  }),
  z.strictObject({
    ...multipleImplementationOptions,
    language: z.literal('kotlin'),
  }),
])
export type HybridObjectPlatformOptions = z.infer<typeof platformOptionsSchema>
export type HybridObjectPlatforms = Partial<
  Record<Platform, HybridObjectPlatformOptions>
>

const platformLanguages: { [K in Platform]: Language[] } = {
  ios: ['swift', 'c++'],
  android: ['kotlin', 'c++'],
}
const allPlatforms = ['ios', 'android'] as const

function parsePlatformOptions(
  typeName: string,
  platform: Platform,
  rawOptions: unknown
): HybridObjectPlatformOptions {
  const parsed = platformOptionsSchema.safeParse(rawOptions)
  if (!parsed.success) {
    throw new Error(
      `${typeName}.${platform}: Invalid HybridObject platform options. Specify either implementation or allowMultipleImplementations: true, never both. ${parsed.error.message}`
    )
  }
  const options = parsed.data
  if (!platformLanguages[platform].includes(options.language)) {
    throw new Error(
      `${typeName}.${platform}: Language "${options.language}" is not supported. ` +
        `Valid languages are: [${platformLanguages[platform].join(', ')}]`
    )
  }
  if (
    options.language !== 'c++' &&
    options.implementation != null &&
    options.allowInheritance
  ) {
    throw new Error(
      `${typeName}.${platform}: A concrete ${options.language} implementation cannot allow inheritance. Use allowMultipleImplementations: true for an inheritable spec, or set allowInheritance: false.`
    )
  }
  return options
}

function isDirectlyType(type: Type, name: string): boolean {
  const symbol = type.getSymbol() ?? type.getAliasSymbol()
  if (symbol?.getName() === name) {
    return true
  }
  return false
}

function extendsType(type: Type, name: string, recursive: boolean): boolean {
  for (const base of getDirectBaseTypes(type)) {
    const isHybrid = isDirectlyType(base, name)
    if (isHybrid) {
      return true
    }
    if (recursive) {
      const baseExtends = extendsType(base, name, recursive)
      if (baseExtends) {
        return true
      }
    }
  }
  return false
}

export function isDirectlyHybridObject(type: Type): boolean {
  return isDirectlyType(type, 'HybridObject')
}

export function isDirectlyAnyHybridObject(type: Type): boolean {
  return isDirectlyType(type, 'AnyHybridObject')
}

export function extendsHybridObject(type: Type, recursive: boolean): boolean {
  return extendsType(type, 'HybridObject', recursive)
}

export function isHybridView(type: Type): boolean {
  // HybridViews are type aliases for `HybridView`, and `Props & Methods` are just intersected together.
  const unionTypes = type.getIntersectionTypes()
  for (const union of unionTypes) {
    const symbol = union.getSymbol()
    if (symbol == null) return false
    return symbol.getName() === 'HybridViewTag'
  }
  return false
}

export function isAnyHybridSubclass(type: Type): boolean {
  if (isDirectlyHybridObject(type)) return false

  if (extendsHybridObject(type, true)) return true

  return false
}

function getDeclaredBases(declaration: Node): ExpressionWithTypeArguments[] {
  if (Node.isInterfaceDeclaration(declaration)) {
    return declaration.getExtends()
  }
  if (Node.isClassDeclaration(declaration)) {
    const base = declaration.getExtends()
    const bases = declaration.getImplements()
    if (base != null) bases.push(base)
    return bases
  }
  return []
}

/** Recognizes invalid generic bases that TypeScript omits from its type graph. */
export function hasHybridObjectBaseDeclaration(declaration: Node): boolean {
  const visited = new Set<Node>()
  function visit(current: Node): boolean {
    if (visited.has(current)) return false
    visited.add(current)
    for (const base of getDeclaredBases(current)) {
      let symbol = base.getExpression().getSymbol()
      if (symbol?.isAlias()) symbol = symbol.getAliasedSymbol()
      if (symbol == null) continue
      const declarations = symbol.getDeclarations()
      if (
        symbol.getName() === 'HybridObject' &&
        declarations.some(belongsToNitroModules)
      ) {
        return true
      }
      if (declarations.some(visit)) return true
    }
    return false
  }
  return visit(declaration)
}

/** Returns only the platforms explicitly configured on this class. */
export function getHybridObjectPlatforms(
  declaration: ClassDeclaration
): HybridObjectPlatforms {
  const name = declaration.getName()
  if (name == null) {
    throw new Error('HybridObject classes must have a name.')
  }
  const platformBases = declaration.getImplements().filter((base) => {
    let symbol = base.getExpression().getSymbol()
    if (symbol?.isAlias()) symbol = symbol.getAliasedSymbol()
    return (
      symbol?.getName() === 'HybridObject' &&
      symbol.getDeclarations().some(belongsToNitroModules)
    )
  })
  const superclass = declaration.getExtends()
  if (superclass != null) platformBases.push(superclass)
  const hasGenericBase = platformBases.some(
    (base) => base.getTypeArguments().length > 0
  )
  if (hasGenericBase) {
    throw new Error(
      `${name}: HybridObject specs cannot use generic base classes. Remove the type arguments and declare native platform metadata with @iOS({ ... }) or @Android({ ... }).`
    )
  }
  if (declaration.getTypeParameters().length > 0) {
    throw new Error(
      `${name}: Generic HybridObject specs are not supported. Declare a concrete class and use @iOS({ ... }) or @Android({ ... }) to configure its native implementation.`
    )
  }
  const decoratorOptions = getHybridObjectDecoratorOptions(declaration, name)
  if (decoratorOptions == null) {
    throw new Error(
      `${name}: Every HybridObject class must declare its own platform decorators in its original .nitro.d.ts spec. Add @iOS({ language: 'swift', implementation: { module: 'MyModule', className: 'Hybrid${name}' } }) or @Android({ language: 'kotlin', allowMultipleImplementations: true }), and publish the decorated spec for downstream generation.`
    )
  }

  const platforms: HybridObjectPlatforms = {}
  for (const platform of allPlatforms) {
    const rawOptions = decoratorOptions[platform]
    if (rawOptions != null) {
      platforms[platform] = parsePlatformOptions(name, platform, rawOptions)
    }
  }
  return platforms
}

export function getHybridObjectPlatformsForType(
  type: Type
): HybridObjectPlatforms {
  const symbol = type.getSymbol()
  const declaration = symbol
    ?.getDeclarations()
    .find(Node.isClassDeclaration)
  if (declaration == null) {
    throw new Error(
      `Cannot find the HybridObject declaration for ${type.getText()}.`
    )
  }
  return getHybridObjectPlatforms(declaration)
}
