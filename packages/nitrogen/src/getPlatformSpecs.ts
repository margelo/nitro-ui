import type { ClassDeclaration, Type } from 'ts-morph'
import { Node } from 'ts-morph'
import { z } from 'zod'
import { getDirectBaseTypes, getHybridObjectNitroModuleConfig } from './utils.js'
import {
  getHybridObjectDecoratorOptions,
  type DecoratorOptions,
} from './getHybridObjectDecoratorOptions.js'
import { getHybridClassManifestOptions } from './hybridClassManifest.js'
import { NitroConfig } from './config/NitroConfig.js'

const platformSchema = z.enum(['ios', 'android'])
export type Platform = z.infer<typeof platformSchema>
const languageSchema = z.enum(['c++', 'swift', 'kotlin'])
export type Language = z.infer<typeof languageSchema>

const nativeNameSchema = z.string().min(1)
const swiftImplementationSchema = z.strictObject({
  className: nativeNameSchema,
})
const swiftProtocolConformanceSchema = z.strictObject({
  protocol: nativeNameSchema,
  module: nativeNameSchema.optional(),
})
const swiftProtocolConformancesSchema = z
  .array(swiftProtocolConformanceSchema)
  .superRefine((conformances, context) => {
    const protocols = new Set<string>()
    for (const [index, conformance] of conformances.entries()) {
      if (protocols.has(conformance.protocol)) {
        context.addIssue({
          code: 'custom',
          path: [index, 'protocol'],
          message: `Swift protocol "${conformance.protocol}" is listed more than once.`,
        })
      }
      protocols.add(conformance.protocol)
    }
  })
  .default([])
const swiftOptions = {
  protocolConformances: swiftProtocolConformancesSchema,
}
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
  namespace: z.array(nativeNameSchema).default([]),
  include: cppIncludeSchema,
  className: nativeNameSchema,
})
const kotlinImplementationSchema = z.strictObject({
  package: z.array(nativeNameSchema).default([]),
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
    ...swiftOptions,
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
    ...swiftOptions,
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

/** Resolve native implementations within the project owning the spec. */
function resolvePlatformImplementation(
  options: HybridObjectPlatformOptions,
  type: Type
): HybridObjectPlatformOptions {
  if (options.implementation == null || options.language === 'swift') {
    return options
  }
  const config = getHybridObjectNitroModuleConfig(type) ?? NitroConfig.current

  switch (options.language) {
    case 'c++':
      return {
        ...options,
        implementation: {
          ...options.implementation,
          namespace: config
            .getCxxNamespace('c++', ...options.implementation.namespace)
            .split('::'),
        },
      }
    case 'kotlin':
      return {
        ...options,
        implementation: {
          ...options.implementation,
          package: config.getAndroidPackageDirectory(
            ...options.implementation.package
          ),
        },
      }
  }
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
  const literalOptions = getHybridObjectLiteralOptions(declaration)
  return parseHybridObjectPlatforms({
    declaration: declaration,
    literalOptions: literalOptions,
  })
}

/**
 * Returns the platform options as written in the class's decorators, or in
 * its package's manifest when the class comes from tsc's `.nitro.d.ts` output.
 */
export function getHybridObjectLiteralOptions(
  declaration: ClassDeclaration
): DecoratorOptions {
  const name = declaration.getName()
  if (name == null) {
    throw new Error('HybridObject classes must have a name.')
  }
  if (declaration.getTypeParameters().length > 0) {
    throw new Error(`${name}: Generic HybridObject specs are not supported.`)
  }
  const decoratorOptions = getHybridObjectDecoratorOptions(declaration, name)
  if (decoratorOptions != null) return decoratorOptions
  // tsc removes the decorators when it emits a spec as .nitro.d.ts.
  if (declaration.getSourceFile().getBaseName().endsWith('.nitro.d.ts')) {
    return getHybridClassManifestOptions(declaration, name)
  }
  throw new Error(
    `${name}: Declare \`@iOS(...)\` or \`@Android(...)\` on this class in its \`.nitro.ts\` spec.`
  )
}

interface ParseHybridObjectPlatformsOptions {
  declaration: ClassDeclaration
  literalOptions: DecoratorOptions
}

/** Validates a class's literal platform options and resolves their implementations. */
export function parseHybridObjectPlatforms({
  declaration,
  literalOptions,
}: ParseHybridObjectPlatformsOptions): HybridObjectPlatforms {
  const platforms = platformSchema.options.filter(
    (platform) => literalOptions[platform] != null
  )
  const entries = platforms.map(
    (platform): [Platform, HybridObjectPlatformOptions] => {
      const options = platformOptionsSchemas[platform].parse(
        literalOptions[platform]
      )
      return [
        platform,
        resolvePlatformImplementation(options, declaration.getType()),
      ]
    }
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
