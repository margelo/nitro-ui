import { walk } from 'oxc-walker'
import { RolldownMagicString, type Plugin } from 'rolldown'
import type { ESTree } from 'rolldown/utils'
import type { FederationOptions } from './shared'

/** A remote that a host or remote lists in app.json, in Module Federation's runtime format. */
export interface ConfiguredRemote {
  name: string
  alias?: string
  entry: string
}

/** Splits a Module Federation remote such as `mini@http://localhost:8082/mini.js`. */
function configuredRemote(alias: string, value: string): ConfiguredRemote {
  const separator = value.indexOf('@')
  const name = value.slice(0, separator)
  const entry = value.slice(separator + 1)

  if (alias === name) {
    return { name: name, entry: entry }
  }

  return { name: name, alias: alias, entry: entry }
}

/** Lists the remotes from app.json, which the build registers with Module Federation. */
export function configuredRemotes(federation: FederationOptions): ConfiguredRemote[] {
  const remotes = Object.entries(federation.remotes).map(([alias, value]) => configuredRemote(alias, value))

  // Module Federation removes a remote's shared packages by the remote's name, so a remote named like the host would remove the host's.
  for (const remote of remotes) {
    if (remote.name === federation.name) {
      throw new Error(`The remote ${remote.name} has the name of the app that loads it. Give one of them another name.`)
    }
  }

  return remotes
}

/** Returns the request of `import('mini/Greeting')` or ``import(`mini/Greeting`)``, or undefined for a computed one. */
function staticRequest(source: ESTree.Expression): string | undefined {
  if (source.type === 'Literal' && typeof source.value === 'string') {
    return source.value
  }

  if (source.type === 'TemplateLiteral' && source.expressions.length === 0) {
    const [quasi] = source.quasis
    return quasi?.value.cooked ?? undefined
  }

  return undefined
}

/**
 * Turns `import('alias/expose')` for remotes in app.json into Module Federation loads, since Hermes has no `import()`.
 * @param importFrom The module that exports `importRemote` to call instead.
 */
export function importRemotes(federation: FederationOptions, importFrom: string): Plugin {
  const aliases = new Set(Object.keys(federation.remotes))

  function isRemoteRequest(request: string): boolean {
    const [alias] = request.split('/')
    return request.includes('/') && alias !== undefined && aliases.has(alias)
  }

  return {
    name: 'nitro-ui-mf-remote-imports',

    // A remote module only loads asynchronously, so a static import of one can't work.
    async resolveId(source, importer, extraOptions) {
      if (!isRemoteRequest(source)) {
        return null
      }

      // A package can be named like a remote's alias, such as `lodash/debounce` next to a remote aliased `lodash`.
      const resolved = await this.resolve(source, importer, { ...extraOptions, skipSelf: true })
      if (resolved !== null) {
        return resolved
      }

      const location = importer === undefined ? '' : ` in ${importer}`
      this.error(`Load ${source}${location} with import('${source}') in the app's own code. Remote modules load asynchronously, so a static import can't load them.`)
    },

    transform: {
      filter: {
        id: { exclude: /[\\/]node_modules[\\/]/ },
        code: /\bimport\s*\(/,
        moduleType: ['js', 'jsx', 'ts', 'tsx'],
      },
      async handler(code, id, meta) {
        const lang = meta.moduleType
        if (aliases.size === 0) {
          return null
        }

        if (lang !== 'js' && lang !== 'jsx' && lang !== 'ts' && lang !== 'tsx') {
          return null
        }

        const program = this.parse(code, { lang: lang })
        const imports: { start: number; end: number; request: string }[] = []

        walk(program, {
          enter(node) {
            if (node.type !== 'ImportExpression') {
              return
            }

            const request = staticRequest(node.source)
            if (request !== undefined && isRemoteRequest(request)) {
              imports.push({ start: node.start, end: node.end, request: request })
            }
          },
        })

        const output = new RolldownMagicString(code)
        let replaced = false

        // Whether each request resolves to a module in the app, such as a package named like a remote's alias.
        const local = new Map<string, boolean>()
        for (const remoteImport of imports) {
          const { request } = remoteImport
          if (local.has(request)) {
            continue
          }

          const resolved = await this.resolve(request, id, { kind: 'dynamic-import', skipSelf: true })
          local.set(request, resolved !== null)

          if (resolved !== null) {
            this.warn(`${id} imports ${request}, which resolves to ${resolved.id} in the app, so the build bundles it instead of loading the remote. Rename the package or the remote's alias to load the remote.`)
          }
        }

        for (const remoteImport of imports) {
          // As with static imports, a package named like a remote's alias keeps its `import()`.
          if (local.get(remoteImport.request) === true) {
            continue
          }

          output.overwrite(remoteImport.start, remoteImport.end, `__nitroMFImportRemote(${JSON.stringify(remoteImport.request)})`)
          replaced = true
        }

        if (!replaced) {
          return null
        }

        output.prepend(`import { importRemote as __nitroMFImportRemote } from ${JSON.stringify(importFrom)};\n`)
        return { code: output }
      },
    },
  }
}
