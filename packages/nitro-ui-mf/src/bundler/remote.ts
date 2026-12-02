import { createHash } from 'node:crypto'
import { basename, dirname, extname, join, resolve } from 'node:path'
import type { BundlerPluginContext } from 'nitro-ui-bundler'
import type { Plugin, PluginContext } from 'rolldown'
import { z } from 'zod'
import { isRange, isVersion } from '../semver'
import { inlineAssets } from './assets'
import { hotVersionVariable } from './devServer'
import { configuredRemotes, importRemotes } from './importRemotes'
import { federationManifest, type ManifestSharedPackage } from './manifest'
import { refreshRemote } from './refresh'
import { isBareSpecifier, packageName, packageVersion, runtimeModulePath, sharedSettings, sharedSpecifiers, type FederationOptions } from './shared'

const containerId = '\0nitro-ui-mf:container'
const sharedPrefix = '\0nitro-ui-mf:shared:'
const runtimeId = '\0nitro-ui-mf:runtime'

function sourceLanguage(id: string) {
  const extension = extname(id)
  if (extension === '.tsx') {
    return 'tsx'
  }
  if (extension === '.ts' || extension === '.mts' || extension === '.cts') {
    return 'ts'
  }
  if (extension === '.jsx') {
    return 'jsx'
  }
  return 'js'
}

/** Lists the names a module exports at runtime, following `export * from` into the modules it re-exports. */
async function exportNames(context: PluginContext, id: string, visited: Set<string>): Promise<string[]> {
  if (visited.has(id)) {
    return []
  }
  visited.add(id)

  const info = await context.load({ id: id })

  // Rolldown lists `export * from` as `*`, and adds a `*` to names that start with one.
  const names = info.exports
    .filter((name) => name !== '*')
    .map((name) => (name.startsWith('**') ? name.slice(1) : name))
  if (!info.exports.includes('*')) {
    return names
  }

  if (info.code === null) {
    throw new Error(`nitro-ui-mf cannot read ${id} to list its exports.`)
  }

  const program = context.parse(info.code, { lang: sourceLanguage(id) })
  for (const statement of program.body) {
    if (statement.type !== 'ExportAllDeclaration') {
      continue
    }
    if (statement.exported !== null || statement.exportKind === 'type') {
      continue
    }

    const source = statement.source.value
    const resolved = await context.resolve(source, id)
    if (resolved === null || resolved.external) {
      throw new Error(`nitro-ui-mf cannot resolve ${source}, which ${id} re-exports.`)
    }

    const reexported = await context.load({ id: resolved.id })
    if (reexported.inputFormat === 'cjs') {
      throw new Error(`nitro-ui-mf cannot list the exports of ${resolved.id}, a CommonJS module that ${id} re-exports with export *.`)
    }

    // `export *` leaves out the default export.
    const reexportedNames = await exportNames(context, resolved.id, visited)
    names.push(...reexportedNames.filter((name) => name !== 'default'))
  }

  const unique = new Set(names)
  return [...unique]
}

/** Generates the container that replaces the remote's entry and exposes the modules from app.json. */
function containerModule(federation: FederationOptions, context: BundlerPluginContext): string {
  const loaders = Object.entries(federation.exposes).map(([request, path]) => {
    // Module Federation requests exposes as `./name`.
    const key = request.startsWith('./') ? request : `./${request}`
    const module = resolve(context.root, path)
    return `  ${JSON.stringify(key)}: () => import(${JSON.stringify(module)}),`
  })

  const containerPath = JSON.stringify(runtimeModulePath('container'))
  const name = JSON.stringify(federation.name)
  const remotes = configuredRemotes(federation)

  // The remote registers its own remotes with the host's nitro-ui-mf, which only loads once the host shares it.
  const options = [`  remotes: ${JSON.stringify(remotes)},`]
  if (remotes.length > 0) {
    options.push(`  federation: () => import("nitro-ui-mf"),`)
  }

  // `nitro-ui-mf start` sets the version, so that development hosts reload the remote when it changes.
  const hot = process.env[hotVersionVariable]
  if (context.mode === 'development' && hot !== undefined) {
    options.push(`  hot: ${JSON.stringify(Number(hot))},`)
  }

  return [
    `import { exposeContainer } from ${containerPath}`,
    `exposeContainer(${name}, {`,
    ...loaders,
    `}, {`,
    ...options,
    `})`,
    '',
  ].join('\n')
}

const remoteManifestSchema = z.looseObject({
  dependencies: z.record(z.string(), z.string()).optional(),
  peerDependencies: z.record(z.string(), z.string()).optional(),
  devDependencies: z.record(z.string(), z.string()).optional(),
})

/** Reads the version ranges that the remote's package.json declares, by package. */
async function declaredRanges(root: string): Promise<Map<string, string>> {
  const file = Bun.file(join(root, 'package.json'))
  if (!(await file.exists())) {
    return new Map()
  }

  const contents: unknown = await file.json()
  const manifest = remoteManifestSchema.parse(contents)
  const declared = { ...manifest.devDependencies, ...manifest.peerDependencies, ...manifest.dependencies }

  return new Map(Object.entries(declared))
}

/** How a remote's module asks for a shared package, as the container's `sharedModule` reads it. */
interface SharedRequirement {
  requiredVersion: string
  singleton: boolean
  strictVersion: boolean
  version?: string
}

/**
 * Returns how the remote asks for a shared package, as in Module Federation. `requiredVersion` is the configured
 * range, the range in the remote's package.json, or `^` and the version the remote builds with.
 */
async function sharedRequirement(
  federation: FederationOptions,
  declared: Map<string, string>,
  specifier: string,
  moduleId: string,
): Promise<{ requirement: SharedRequirement; fallback: boolean; version: string }> {
  const name = packageName(specifier)
  const settings = sharedSettings(federation, specifier)

  let range = settings.requiredVersion

  // Specifiers such as `workspace:*` and `catalog:` aren't version ranges.
  const declaredRange = declared.get(name)
  if (range === undefined && declaredRange !== undefined && isRange(declaredRange)) {
    range = declaredRange
  }

  const version = settings.version ?? (await packageVersion(moduleId, name))
  const needsVersion = settings.fallback || range === undefined
  if (needsVersion && !isVersion(version)) {
    throw new Error(`${name} has the version ${version}, which isn't a semver version. Set its version or requiredVersion in the remote's shared settings.`)
  }

  const requirement: SharedRequirement = {
    requiredVersion: range ?? `^${version}`,
    singleton: settings.singleton,
    strictVersion: settings.strictVersion,
  }

  if (settings.fallback) {
    requirement.version = version
  }

  return { requirement: requirement, fallback: settings.fallback, version: version }
}

/**
 * Generates the module that a remote imports in place of a shared package. It runs a shared copy, or the remote's
 * own copy when no shared one satisfies the remote and the package's settings bundle it.
 */
async function sharedModuleCode(
  context: PluginContext,
  specifier: string,
  moduleId: string,
  requirement: SharedRequirement,
  fallback: boolean,
): Promise<string> {
  const containerPath = JSON.stringify(runtimeModulePath('container'))
  const ownPath = JSON.stringify(moduleId)

  // Reads the module's format and export names. Without a fallback nothing imports it, so the remote leaves it out.
  const info = await context.load({ id: moduleId })
  const commonJS = info.inputFormat === 'cjs'

  // A shared copy is a module namespace, whose `default` is a CommonJS module's module.exports, so the remote's own
  // copy takes the same shape. `require` runs it only when the remote needs it.
  const args = [JSON.stringify(specifier), JSON.stringify(requirement)]
  if (fallback) {
    args.push(commonJS ? `() => ({ default: require(${ownPath}) })` : `() => require(${ownPath})`)
  }

  const lookup = `sharedModule(${args.join(', ')})`

  if (commonJS) {
    // Importers get the shared exports object, as they would from their own copy.
    return `module.exports = require(${containerPath}).${lookup}.default\n`
  }

  const names = await exportNames(context, moduleId, new Set())
  const lines = [
    `import { sharedModule } from ${containerPath}`,
    `const shared = ${lookup}`,
  ]
  for (const [index, name] of names.entries()) {
    lines.push(`const export${index} = shared[${JSON.stringify(name)}]`)
  }

  const exported = names.map((name, index) => `export${index} as ${JSON.stringify(name)}`)
  lines.push(`export { ${exported.join(', ')} }`)

  return `${lines.join('\n')}\n`
}

/** Builds a remote's container, which uses its host's shared packages instead of bundling its own copies. */
export function remotePlugins(federation: FederationOptions, context: BundlerPluginContext): Plugin[] {
  const specifiers = new Set(sharedSpecifiers(federation.shared))
  const sharedPackages = new Set([...specifiers].map(packageName))

  // The module each shared specifier resolved to when first imported, which gives its version and exports.
  const sharedModules = new Map<string, string>()

  // The version ranges in the remote's package.json, which it reads when it first needs one.
  let declared: Promise<Map<string, string>> | undefined

  // The shared packages that the remote's manifest lists, by specifier.
  const manifestShared = new Map<string, ManifestSharedPackage>()

  /** Writes `mf-manifest.json` next to the bundle, for hosts that list the manifest instead of the bundle. */
  async function writeManifest(code: string): Promise<void> {
    const output = context.output
    if (federation.manifest === false || output === undefined) {
      return
    }

    const fileName = typeof federation.manifest === 'object' ? federation.manifest.fileName : 'mf-manifest.json'
    if (fileName.includes('[platform]') && context.platform === undefined) {
      throw new Error(`The manifest's file name ${fileName} names [platform], so build the remote with --platform.`)
    }

    const path = join(dirname(output), fileName.split('[platform]').join(context.platform ?? ''))

    // Release builds compile this code to bytecode, which changes whenever the code does.
    const buildVersion = createHash('sha256').update(code).digest('hex').slice(0, 16)
    const pluginVersion = await packageVersion(runtimeModulePath('index'), 'nitro-ui-mf')

    const manifest = federationManifest({
      name: federation.name,
      remoteEntry: basename(output),
      buildVersion: buildVersion,
      pluginVersion: pluginVersion,
      exposes: federation.exposes,
      shared: [...manifestShared.values()],
      remotes: configuredRemotes(federation),
    })

    await Bun.write(path, `${JSON.stringify(manifest, null, 2)}\n`)
  }

  // Modules of shared packages that the remote imports by a specifier it does not share, by module id.
  const unsharedImports = new Map<string, { source: string; importer: string | undefined }>()

  const plugin: Plugin = {
    name: 'nitro-ui-mf-remote',

    async resolveId(source, importer, extraOptions) {
      // The container replaces the app's entry, so the entry file from app.json doesn't need to exist.
      if (importer === undefined && extraOptions.isEntry) {
        return containerId
      }

      // The host has already installed the runtime globals, and a second copy would replace them.
      if (source === 'nitro-ui-runtime') {
        return runtimeId
      }

      if (specifiers.has(source)) {
        if (!sharedModules.has(source)) {
          // Resolving from the importer also finds packages that only another dependency installs.
          // The container has no directory, so its imports resolve from the remote's root.
          const from = importer === containerId ? join(context.root, 'app.json') : importer
          const resolved = await this.resolve(source, from, { ...extraOptions, skipSelf: true })
          if (resolved === null || resolved.external) {
            return null
          }

          sharedModules.set(source, resolved.id)
        }

        return `${sharedPrefix}${source}`
      }

      if (!isBareSpecifier(source) || !sharedPackages.has(packageName(source))) {
        return null
      }

      const resolved = await this.resolve(source, importer, { ...extraOptions, skipSelf: true })
      if (resolved !== null && !resolved.external) {
        unsharedImports.set(resolved.id, { source: source, importer: importer })
      }

      return resolved
    },

    async load(id) {
      if (id === containerId) {
        return containerModule(federation, context)
      }
      if (id === runtimeId) {
        return ''
      }
      if (!id.startsWith(sharedPrefix)) {
        return null
      }

      const specifier = id.slice(sharedPrefix.length)
      const moduleId = sharedModules.get(specifier)
      if (moduleId === undefined) {
        throw new Error(`nitro-ui-mf did not resolve ${specifier} before loading it.`)
      }

      declared ??= declaredRanges(context.root)
      const { requirement, fallback, version } = await sharedRequirement(federation, await declared, specifier, moduleId)

      manifestShared.set(specifier, {
        specifier: specifier,
        version: version,
        singleton: requirement.singleton,
        requiredVersion: requirement.requiredVersion,
      })

      return sharedModuleCode(this, specifier, moduleId, requirement, fallback)
    },

    async generateBundle(_outputOptions, bundle) {
      // Reading export names loads modules that the remote leaves out, so only warn about bundled ones.
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') {
          continue
        }

        if (output.isEntry) {
          await writeManifest(output.code)
        }

        for (const id of output.moduleIds) {
          const unshared = unsharedImports.get(id)
          if (unshared === undefined) {
            continue
          }

          const importer = unshared.importer ?? 'The remote'
          this.warn(`${importer} imports ${unshared.source}, which nitro-ui-mf does not share, so the remote bundles its own copy. Share ${unshared.source} if it keeps state.`)
        }
      }
    },
  }

  // A remote's `import()` of its own remotes loads them through the host's nitro-ui-mf, which it shares.
  const plugins = [inlineAssets(), importRemotes(federation, 'nitro-ui-mf'), plugin]
  if (context.mode === 'development') {
    plugins.push(refreshRemote(federation, context))
  }

  return plugins
}
