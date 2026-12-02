import { realpathSync } from 'node:fs'
import type { BundlerPluginContext } from 'nitro-ui-bundler'
import { walk } from 'oxc-walker'
import { RolldownMagicString, type Plugin } from 'rolldown'
import { packageName, packageVersion, runtimeModulePath, sharedSpecifiers, type FederationOptions } from './shared'

const initSpecifier = 'nitro-ui-mf:init'
const initId = '\0nitro-ui-mf:init'

function exactPath(paths: Iterable<string>): RegExp {
  const escaped = [...paths].map((path) => path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(`^(?:${escaped.join('|')})$`)
}

/** Splits a Module Federation remote such as `mini@http://localhost:8082/mini.js`. */
function configuredRemote(alias: string, value: string) {
  const separator = value.indexOf('@')
  const name = value.slice(0, separator)
  const entry = value.slice(separator + 1)

  if (alias === name) {
    return { name: name, entry: entry }
  }
  return { name: name, alias: alias, entry: entry }
}

/** Initializes Module Federation at the start of the host's entry, sharing its packages with remotes. */
function initializeFederation(federation: FederationOptions, context: BundlerPluginContext): Plugin {
  const specifiers = sharedSpecifiers(federation.shared)
  const remotes = Object.entries(federation.remotes).map(([alias, value]) => configuredRemote(alias, value))
  const entries = new Set([context.entry, realpathSync(context.entry)])

  return {
    name: 'nitro-ui-mf-host',

    resolveId(source, importer, extraOptions) {
      if (source === initSpecifier) {
        return initId
      }

      // The init module has no directory, so its imports resolve from the entry.
      if (importer === initId) {
        return this.resolve(source, context.entry, { ...extraOptions, skipSelf: true })
      }

      return null
    },

    async load(id) {
      if (id !== initId) {
        return null
      }

      const imports: string[] = []
      const shared: string[] = []

      for (const [index, specifier] of specifiers.entries()) {
        const name = packageName(specifier)
        const resolved = await this.resolve(specifier, context.entry, { skipSelf: true })
        if (resolved === null || resolved.external) {
          throw new Error(`nitro-ui-mf shares ${specifier}, but the app cannot resolve it. Add ${name} to the app's dependencies or remove ${specifier} from the shared list.`)
        }

        const version = await packageVersion(resolved.id, name)
        imports.push(`import * as shared${index} from ${JSON.stringify(specifier)}`)
        shared.push(`  ${JSON.stringify(specifier)}: { version: ${JSON.stringify(version)}, module: shared${index} },`)
      }

      // The shared packages come first, so the renderer installs the runtime globals before Module Federation starts.
      imports.push(`import { Platform } from "nitro-ui-core"`)
      imports.push(`import { initFederation } from ${JSON.stringify(runtimeModulePath('initFederation'))}`)

      const name = JSON.stringify(federation.name)
      const remoteList = JSON.stringify(remotes)
      const call = `initFederation(${name}, ${remoteList}, {\n${shared.join('\n')}\n}, Platform.OS)`

      return `${imports.join('\n')}\n${call}\n`
    },

    transform: {
      filter: { id: exactPath(entries) },
      handler(code) {
        const output = new RolldownMagicString(code)
        output.prepend(`import ${JSON.stringify(initSpecifier)};\n`)
        return { code: output }
      },
    },
  }
}

/** Turns `import('alias/expose')` for remotes in app.json into Module Federation loads, since Hermes has no `import()`. */
function importRemotes(federation: FederationOptions): Plugin {
  const aliases = new Set(Object.keys(federation.remotes))
  const importRemotePath = runtimeModulePath('importRemote')

  return {
    name: 'nitro-ui-mf-remote-imports',

    transform: {
      filter: {
        id: { exclude: /[\\/]node_modules[\\/]/ },
        code: 'import(',
        moduleType: ['js', 'jsx', 'ts', 'tsx'],
      },
      handler(code, _id, meta) {
        const lang = meta.moduleType
        if (aliases.size === 0) {
          return null
        }
        if (lang !== 'js' && lang !== 'jsx' && lang !== 'ts' && lang !== 'tsx') {
          return null
        }

        const program = this.parse(code, { lang: lang })
        const output = new RolldownMagicString(code)
        let replaced = false

        walk(program, {
          enter(node) {
            if (node.type !== 'ImportExpression') {
              return
            }
            if (node.source.type !== 'Literal' || typeof node.source.value !== 'string') {
              return
            }

            const request = node.source.value
            const [alias] = request.split('/')
            if (alias === undefined || !aliases.has(alias)) {
              return
            }

            output.overwrite(node.start, node.end, `__nitroMFImportRemote(${JSON.stringify(request)})`)
            replaced = true
          },
        })

        if (!replaced) {
          return null
        }

        output.prepend(`import { importRemote as __nitroMFImportRemote } from ${JSON.stringify(importRemotePath)};\n`)
        return { code: output }
      },
    },
  }
}

// Hermes can't parse `import()`. The runtime only calls it for ES module remotes,
// and nitro-ui-mf loads remotes with its own runtime plugin.
function removeFederationImports(): Plugin {
  return {
    name: 'nitro-ui-mf-remove-imports',

    transform: {
      filter: {
        id: /[\\/]@module-federation[\\/]runtime-core[\\/]dist[\\/]utils[\\/]load\.c?js$/,
        code: 'import(',
      },
      handler(code) {
        const program = this.parse(code, { lang: 'js' })
        const output = new RolldownMagicString(code)

        walk(program, {
          enter(node) {
            if (node.type !== 'ImportExpression') {
              return
            }
            output.overwrite(node.start, node.end, 'Promise.reject(new Error("NitroUI loads remotes with the nitro-ui-mf runtime plugin."))')
          },
        })

        return { code: output }
      },
    },
  }
}

export function hostPlugins(federation: FederationOptions, context: BundlerPluginContext): Plugin[] {
  return [
    initializeFederation(federation, context),
    importRemotes(federation),
    removeFederationImports(),
  ]
}
