import { resolve } from 'node:path'
import type { RolldownPluginOption } from 'rolldown'
import type { BundleMode } from './bundle'
import type { BundlePlatform } from './inlinePlatform'

export type PluginEntry = string | [string, unknown]

export interface AppPlugins {
  root: string
  entries: PluginEntry[]
  /** The file that the build writes the bundle to, such as `nitro-ui bundle --output`. */
  output?: string
}

export interface BundlerPluginContext {
  root: string
  /** The app's entry module, as an absolute path. */
  entry: string
  /** Undefined when the build doesn't target one platform. */
  platform: BundlePlatform | undefined
  mode: BundleMode
  /** The file that the build writes the bundle to. Undefined for the dev server and `nitro-ui test`, which keep bundles in memory. */
  output: string | undefined
}

/** The default export of a module listed in app.json's `bundler.plugins`. `options` is the JSON value listed with it. */
export type BundlerPluginFactory = (context: BundlerPluginContext, options: unknown) => RolldownPluginOption

function isPluginFactory(value: unknown): value is BundlerPluginFactory {
  return typeof value === 'function'
}

/** Reads the list `nitro-ui start` passes to the dev server after validating app.json. */
export function parsePluginEntries(json: string): PluginEntry[] {
  const entries: unknown = JSON.parse(json)
  if (!Array.isArray(entries)) throw new Error('Start the dev server with nitro-ui start.')
  return entries.map((entry: unknown): PluginEntry => {
    if (typeof entry === 'string') return entry
    if (Array.isArray(entry)) {
      const [specifier, options]: unknown[] = entry
      if (typeof specifier === 'string') return [specifier, options]
    }
    throw new Error(`Unexpected bundler plugin ${JSON.stringify(entry)}.`)
  })
}

/** Imports each module in app.json's `bundler.plugins` and calls its default export for this build. */
export async function appPlugins(plugins: AppPlugins | undefined, entry: string, platform: BundlePlatform | undefined, mode: BundleMode): Promise<RolldownPluginOption[]> {
  if (plugins === undefined) return []
  const context: BundlerPluginContext = { root: plugins.root, entry: resolve(entry), platform: platform, mode: mode, output: plugins.output }
  return Promise.all(plugins.entries.map(async (entry) => {
    const [specifier, options] = typeof entry === 'string' ? [entry, undefined] : entry
    const path = Bun.resolveSync(specifier, plugins.root)
    const module: unknown = await import(path)
    const factory = typeof module === 'object' && module !== null && 'default' in module ? module.default : undefined
    if (!isPluginFactory(factory)) throw new Error(`The bundler plugin ${specifier} must default-export a function that returns Rolldown plugins.`)
    return factory(context, options)
  }))
}
