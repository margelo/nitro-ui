import { relative } from 'node:path'
import type { BundlerPluginContext } from 'nitro-ui-bundler'
import type { Plugin } from 'rolldown'
import { transform } from 'rolldown/utils'
import type { FederationOptions } from './shared'

/**
 * Registers a development remote's components with the host's React Refresh runtime, so that reloading the remote
 * updates them in place and keeps their state, as hot updates do for the host's own components.
 */
export function refreshRemote(federation: FederationOptions, context: BundlerPluginContext): Plugin {
  return {
    name: 'nitro-ui-mf-refresh',

    transform: {
      // Bundler plugins run before NitroUI's, so this waits for the React Compiler and registers compiled components,
      // as the dev server's refresh does for the host's own code.
      order: 'post',
      filter: {
        id: { include: /\.[jt]sx?$/, exclude: /[\\/]node_modules[\\/]/ },
      },
      async handler(source, id) {
        const { code, map, errors } = await transform(id, source, {
          sourcemap: true,
          jsx: { runtime: 'automatic', development: true, refresh: true },
        })

        const [error] = errors
        if (error !== undefined) {
          this.error(error)
        }

        if (map === null || map === undefined) {
          throw new Error(`React Refresh transform did not return a source map for ${id}.`)
        }

        // Component IDs name the remote, so they never match the host's or another remote's components.
        const moduleId = JSON.stringify(`${federation.name}:${relative(context.root, id)}`)

        // A host without the React Refresh runtime, such as one that runs without its dev server, ignores the calls.
        const declarations = [
          `const $RefreshReg$ = (type, name) => globalThis.__reactRefresh?.register(type, ${moduleId} + ' ' + name);`,
          `const $RefreshSig$ = globalThis.__reactRefresh?.createSignatureFunctionForTransform ?? (() => (type) => type);`,
        ]

        return {
          code: `${declarations.join('\n')}\n${code}`,
          // The two declarations precede the mapped transform output.
          map: { ...map, mappings: `;;${map.mappings}` },
        }
      },
    },
  }
}
