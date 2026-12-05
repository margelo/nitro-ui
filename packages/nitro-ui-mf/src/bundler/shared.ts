import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { isRange, isVersion } from '../semver'

/**
 * Packages that hosts always share. A second copy would split React's or the renderer's state.
 * The renderer comes first: it imports nitro-ui-runtime, which installs the globals the other packages use.
 */
const defaultShared = [
  'nitro-ui-renderer',
  'nitro-ui-renderer/hybrids',
  'nitro-ui-core',
  'react',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
  'react/compiler-runtime',
  // Remotes load their own remotes with the host's Module Federation instance.
  'nitro-ui-mf',
]

// Module Federation names remotes after the container that the remote's bundle publishes.
const containerName = z.string().regex(/^[A-Za-z_$][\w$]*$/, 'Use a JavaScript identifier.')
const remoteAlias = z.string().regex(/^[^/@]+$/, 'Use an alias without "/" or "@".')
const remoteEntry = z.string().regex(/^[A-Za-z_$][\w$]*@.+$/, 'Use "name@url".')

/** How a host checks the code signatures of its remotes. */
const signingSchema = z.strictObject({
  /** Path to the RSA public key in PEM format, relative to the app's root. */
  publicKey: z.string().min(1),
  /** `strict` requires every remote to be signed. `lax` also runs unsigned JavaScript remotes in development builds. */
  verify: z.enum(['strict', 'lax']).default('strict'),
})

/**
 * A Module Federation runtime plugin: a module specifier, or a specifier and the options that the module's default
 * export receives. Relative specifiers start at the app's root.
 */
const runtimePluginSchema = z.union([
  z.string().min(1),
  z.tuple([z.string().min(1), z.record(z.string(), z.unknown())]),
])

/** A shared package's settings, as in Module Federation and Re.Pack. They apply to remotes. */
const sharedConfigSchema = z.strictObject({
  /**
   * The versions that the remote runs with, such as `^19.3.0`. By default, the range in the remote's package.json,
   * or `^` and the version the remote builds with.
   */
  requiredVersion: z.string().min(1).refine(isRange, 'Use a semver range, such as "^19.3.0".').optional(),
  /** Runs one copy for the host and every remote, even when its version doesn't satisfy `requiredVersion`. */
  singleton: z.boolean().optional(),
  /** With `singleton`, fails instead of warning when the one copy doesn't satisfy `requiredVersion`. */
  strictVersion: z.boolean().optional(),
  /** `false` leaves the remote's own copy out, so the remote only runs with a host that shares the package. */
  import: z.literal(false).optional(),
  /** The version of the remote's own copy. By default, the version in the package's package.json. */
  version: z.string().refine(isVersion, 'Use a semver version, such as "19.3.0".').optional(),
  /** Accepted for Re.Pack configurations. A NitroUI remote is one bundle, so it has no lazy chunks to make eager. */
  eager: z.boolean().optional(),
})

export type SharedConfig = z.infer<typeof sharedConfigSchema>

/** How a remote gets a shared package, after the defaults apply. */
export interface SharedSettings {
  singleton: boolean
  strictVersion: boolean
  /** Whether the remote bundles its own copy, which it runs when no compatible copy is shared. */
  fallback: boolean
  requiredVersion: string | undefined
  version: string | undefined
}

/** Reads a string entry as the range it requires, as in Module Federation's `{ "react": "^19.3.0" }`. */
function sharedEntry(value: unknown): unknown {
  if (typeof value === 'string') {
    return { requiredVersion: value }
  }

  return value
}

// A package's settings, or the range it requires.
const sharedEntrySchema = z.preprocess(sharedEntry, sharedConfigSchema)

/** A list of packages, or packages with their settings as in Module Federation. */
const sharedSchema = z
  .union([z.array(z.string().min(1)), z.record(z.string().min(1), sharedEntrySchema)])
  .default([])
  .transform((shared): Record<string, SharedConfig> => {
    if (!Array.isArray(shared)) {
      return shared
    }

    const entries = shared.map((specifier) => [specifier, {}] as const)
    return Object.fromEntries(entries)
  })

/** The nitro-ui-mf plugin's options in app.json, shaped like Module Federation's. */
export const federationOptionsSchema = z.strictObject({
  name: containerName,
  /** Remotes this host imports as `alias/expose`, such as `{ "mini": "mini@http://localhost:8082/mini.[platform].js" }`. */
  remotes: z.record(remoteAlias, remoteEntry).default({}),
  /** Modules this remote exposes, such as `{ "./Greeting": "./src/Greeting.tsx" }`. */
  exposes: z.record(z.string().min(1), z.string().min(1)).default({}),
  /**
   * More packages to share, such as nitro-ui-navigation, as a list or with settings such as `requiredVersion`.
   * A remote's list must be part of its host's list.
   */
  shared: sharedSchema,
  /**
   * Whether a remote's build writes `mf-manifest.json` next to its bundle, and its file name, where `[platform]`
   * becomes `ios` or `android`. Hosts can list the manifest's URL instead of the bundle's.
   */
  manifest: z.union([z.boolean(), z.strictObject({ fileName: z.string().min(1) })]).optional(),
  /** Lets a host verify remote bundles. Release builds only run signed remotes. */
  signing: signingSchema.optional(),
  /**
   * Module Federation runtime plugins that the host registers when it starts, as in Re.Pack, such as
   * `["./src/retryPlugin.ts", ["./src/fallbackPlugin.ts", { "message": "Unavailable" }]]`.
   */
  runtimePlugins: z.array(runtimePluginSchema).default([]),
})

export type FederationOptions = z.infer<typeof federationOptionsSchema>

// Folders inside a package can have their own package.json without a name, such as one that only sets `type`.
const packageManifestSchema = z.looseObject({
  name: z.string().optional(),
  version: z.string().min(1).optional(),
})

/** Returns a module of this package by absolute path, so generated code finds it from any importer. */
export function runtimeModulePath(name: string): string {
  const url = new URL(`../${name}.ts`, import.meta.url)
  return fileURLToPath(url)
}

/**
 * Returns the settings of a shared specifier, from the specifier's entry or its package's.
 * The packages that every host shares run as one copy, and remotes leave them out. Other packages follow
 * Module Federation's defaults: remotes bundle their own copy and use a shared one whose version satisfies theirs.
 */
export function sharedSettings(federation: FederationOptions, specifier: string): SharedSettings {
  const config = federation.shared[specifier] ?? federation.shared[packageName(specifier)] ?? {}
  const builtIn = defaultShared.includes(specifier)

  return {
    singleton: config.singleton ?? builtIn,
    strictVersion: config.strictVersion ?? false,
    fallback: !builtIn && config.import !== false,
    requiredVersion: config.requiredVersion,
    version: config.version,
  }
}

/** Returns the specifiers a host or remote shares: the defaults and the listed ones. */
export function sharedSpecifiers(shared: Record<string, SharedConfig>): string[] {
  const specifiers = new Set([...defaultShared, ...Object.keys(shared)])
  return [...specifiers]
}

/** Returns the package that a bare specifier names, such as `react` for `react/jsx-runtime`. */
export function packageName(specifier: string): string {
  const segments = specifier.split('/')
  const length = specifier.startsWith('@') ? 2 : 1
  return segments.slice(0, length).join('/')
}

/** Whether a specifier names a package, rather than a path, a virtual module or a built-in such as `node:fs`. */
export function isBareSpecifier(specifier: string): boolean {
  const first = specifier[0]
  if (first === undefined || first === '.' || first === '/' || first === '#' || first === '\0') {
    return false
  }
  return !specifier.includes(':')
}

const lockfiles = ['bun.lock', 'bun.lockb', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml']

/**
 * Finds the lockfile of the project that contains `directory`. Installs that keep each version in its own directory,
 * such as Bun's isolated installs, change the lockfile but not the package.json of the version they replace.
 */
export async function findLockfile(directory: string): Promise<string | undefined> {
  let current = directory

  while (true) {
    for (const name of lockfiles) {
      const path = join(current, name)
      if (await Bun.file(path).exists()) {
        return path
      }
    }

    const parent = dirname(current)
    if (parent === current) {
      return undefined
    }

    current = parent
  }
}

/**
 * Reads the version of the package named `name` that contains the module `id`.
 * @param watch Called with the package.json it reads, so a dev server builds again when the version changes.
 */
export async function packageVersion(id: string, name: string, watch?: (path: string) => void): Promise<string> {
  let directory = dirname(id)

  while (true) {
    const path = join(directory, 'package.json')
    const file = Bun.file(path)

    if (await file.exists()) {
      const contents: unknown = await file.json()
      const manifest = packageManifestSchema.parse(contents)

      if (manifest.name === name) {
        watch?.(path)

        if (manifest.version === undefined) {
          throw new Error(`The package.json of ${name} in ${directory} has no version.`)
        }
        return manifest.version
      }
    }

    const parent = dirname(directory)
    if (parent === directory) {
      throw new Error(`nitro-ui-mf cannot find the package.json of ${name} above ${id}.`)
    }
    directory = parent
  }
}
