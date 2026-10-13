import type { ClassDeclaration, Type } from 'ts-morph'
import { Node } from 'ts-morph'
import { z } from 'zod'
import { getDirectBaseTypes } from './utils.js'
import { getHybridObjectDecoratorOptions } from './getHybridObjectDecoratorOptions.js'
import { ANDROID_BASE_NAMESPACE, CXX_BASE_NAMESPACE } from './config/namespaces.js'

const platformSchema = z.enum(['ios', 'android'])
export type Platform = z.infer<typeof platformSchema>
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
  'Use a complete C++ include, such as <Library/HybridImage.hpp> or "HybridImage.hpp".'
)
const cppImplementationSchema = z.strictObject({
  namespace: z
    .array(nativeNameSchema)
    .transform((namespace) => [...CXX_BASE_NAMESPACE, ...namespace]),
  include: cppIncludeSchema,
  className: nativeNameSchema,
})
const kotlinImplementationSchema = z.strictObject({
  package: z
    .array(nativeNameSchema)
    .transform((subpackage) => [...ANDROID_BASE_NAMESPACE, ...subpackage]),
  className: nativeNameSchema,
})

const concreteImplementationOptions = {
  allowInheritance: z.literal(false).default(false),
  allowMultipleImplementations: z.never().optional(),
}
const multipleImplementationOptions = {
  allowInheritance: z.boolean().default(false),
  allowMultipleImplementations: z.literal(true),
  implementation: z.never().optional(),
}
const platformOptionsSchema = z.union([
  z.strictObject({
    ...concreteImplementationOptions,
    language: z.literal('swift'),
    implementation: swiftImplementationSchema,
  }),
  z.strictObject({
    ...concreteImplementationOptions,
    language: z.literal('c++'),
    implementation: cppImplementationSchema,
  }),
  z.strictObject({
    ...concreteImplementationOptions,
    language: z.literal('kotlin'),
    implementation: kotlinImplementationSchema,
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

const platformOptionsSchemas = {
  ios: platformOptionsSchema.refine((options) => options.language !== 'kotlin', {
    path: ['language'],
    message: 'iOS supports only Swift and C++ implementations.',
  }),
  android: platformOptionsSchema.refine((options) => options.language !== 'swift', {
    path: ['language'],
    message: 'Android supports only Kotlin and C++ implementations.',
  }),
}

/** Matches the root HybridObject class, excluding derived specs. */
export function isHybridObjectBaseClass(type: Type): boolean {
  const symbol = type.getSymbol() ?? type.getAliasSymbol()
  return symbol?.getName() === 'HybridObject'
}

/** Matches direct and indirect HybridObject descendants, excluding the root class. */
export function isSomeHybridObject(type: Type): boolean {
  return getDirectBaseTypes(type).some(
    (base) => isHybridObjectBaseClass(base) || isSomeHybridObject(base)
  )
}

export function isDirectlyAnyHybridObject(type: Type): boolean {
  const symbol = type.getSymbol() ?? type.getAliasSymbol()
  return symbol?.getName() === 'AnyHybridObject'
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

/** Returns only the platforms explicitly configured on this class. */
export function getHybridObjectPlatforms(
  declaration: ClassDeclaration
): HybridObjectPlatforms {
  const name = declaration.getName()
  if (name == null) {
    throw new Error('HybridObject classes must have a name.')
  }
  if (declaration.getTypeParameters().length > 0) {
    throw new Error(`${name}: Generic HybridObject specs are not supported.`)
  }
  const decoratorOptions = getHybridObjectDecoratorOptions(declaration, name)
  if (decoratorOptions == null) {
    throw new Error(
      `${name}: Declare \`@iOS(...)\` or \`@Android(...)\` on this class in its original \`.nitro.d.ts\` spec.`
    )
  }

  const platforms = platformSchema.options.filter(
    (platform) => decoratorOptions[platform] != null
  )
  const entries = platforms.map(
    (platform): [Platform, HybridObjectPlatformOptions] => [
      platform,
      platformOptionsSchemas[platform].parse(decoratorOptions[platform]),
    ]
  )
  return Object.fromEntries(entries)
}

export function getHybridObjectPlatformsForType(
  type: Type
): HybridObjectPlatforms {
  const symbol = type.getSymbol()
  const declaration = symbol?.getDeclarations().find(Node.isClassDeclaration)
  if (declaration == null) {
    throw new Error(
      `Cannot find the HybridObject declaration for ${type.getText()}.`
    )
  }
  return getHybridObjectPlatforms(declaration)
}
