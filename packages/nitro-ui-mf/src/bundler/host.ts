import { createPublicKey } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { BundlerPluginContext } from 'nitro-ui-bundler'
import { walk } from 'oxc-walker'
import { RolldownMagicString, type Plugin } from 'rolldown'
import type { ESTree } from 'rolldown/utils'
import { z } from 'zod'
import { packageName, packageVersion, runtimeModulePath, sharedSpecifiers, type FederationOptions } from './shared'

const initSpecifier = 'nitro-ui-mf:init'
// The `.mjs` extension gives the module Node's CommonJS interop: `default` of a CommonJS namespace is its
// module.exports, even when it sets `__esModule`, so remotes get the same exports as from their own copy.
const initId = '\0nitro-ui-mf:init.mjs'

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

const appManifestSchema = z.looseObject({
  dependencies: z.record(z.string(), z.string()).optional(),
  optionalDependencies: z.record(z.string(), z.string()).optional(),
})

/**
 * Checks that the app depends on nitro-ui-mf at runtime. The nitro-ui CLI only links the native module that
 * verifies signatures for packages in `dependencies` or `optionalDependencies`.
 */
async function checkDependency(root: string): Promise<void> {
  const contents: unknown = await Bun.file(join(root, 'package.json')).json()
  const manifest = appManifestSchema.parse(contents)
  const dependencies = { ...manifest.dependencies, ...manifest.optionalDependencies }

  if (dependencies['nitro-ui-mf'] === undefined) {
    throw new Error('Add nitro-ui-mf to the app\'s dependencies, not devDependencies. Its native module verifies remote signatures.')
  }
}

/** Reads the PEM public key that verifies remote bundles. Hosts verify RS256 signatures from RSA keys of 2048 bits or more. */
async function readPublicKey(path: string): Promise<string> {
  const file = Bun.file(path)
  if (!(await file.exists())) {
    throw new Error(`nitro-ui-mf cannot find the signing public key at ${path}.`)
  }

  const publicKey = await file.text()
  if (!publicKey.includes('-----BEGIN PUBLIC KEY-----')) {
    const command = 'openssl rsa -in private.pem -pubout -out public.pem'
    throw new Error(`${path} is not a PEM public key. Export one with \`${command}\`.`)
  }

  const key = createPublicKey(publicKey)
  if (key.asymmetricKeyType !== 'rsa') {
    throw new Error(`${path} must hold an RSA public key. This key is ${key.asymmetricKeyType ?? 'not an asymmetric key'}.`)
  }

  const bits = key.asymmetricKeyDetails?.modulusLength ?? 0
  if (bits < 2048) {
    throw new Error(`${path} must hold an RSA key of at least 2048 bits. This key has ${bits}.`)
  }

  return publicKey
}

/** Initializes Module Federation at the start of the host's entry, sharing its packages with remotes. */
function initializeFederation(federation: FederationOptions, context: BundlerPluginContext): Plugin {
  const specifiers = sharedSpecifiers(federation.shared)
  const remotes = Object.entries(federation.remotes).map(([alias, value]) => configuredRemote(alias, value))
  const entries = new Set([context.entry, realpathSync(context.entry)])

  // Module Federation removes a remote's shared packages by the remote's name, so a remote named like the host would remove the host's.
  for (const remote of remotes) {
    if (remote.name === federation.name) {
      throw new Error(`The remote ${remote.name} has the host's name. Give the host or the remote another name.`)
    }
  }

  return {
    name: 'nitro-ui-mf-host',

    async buildStart() {
      await checkDependency(context.root)

      if (context.mode === 'production' && federation.signing === undefined) {
        this.warn('This Release build can\'t load remotes: Release builds only run signed remotes, and the host has no "signing" option.')
      }
    },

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

      // The shared packages come first, so nitro-ui-runtime installs its globals before Module Federation starts.
      imports.push(`import { Platform } from "nitro-ui-core"`)
      imports.push(`import { initFederation } from ${JSON.stringify(runtimeModulePath('initFederation'))}`)

      let signing: string
      if (federation.signing === undefined) {
        signing = 'undefined'
      } else {
        const path = resolve(context.root, federation.signing.publicKey)
        this.addWatchFile(path)
        const publicKey = await readPublicKey(path)
        signing = JSON.stringify({ publicKey: publicKey, verify: federation.signing.verify })
      }

      const call = [
        'initFederation({',
        `  name: ${JSON.stringify(federation.name)},`,
        `  remotes: ${JSON.stringify(remotes)},`,
        `  shared: {`,
        ...shared.map((line) => `  ${line}`),
        `  },`,
        `  platform: Platform.OS,`,
        `  signing: ${signing},`,
        '})',
      ]

      return `${imports.join('\n')}\n${call.join('\n')}\n`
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

/** Turns `import('alias/expose')` for remotes in app.json into Module Federation loads, since Hermes has no `import()`. */
function importRemotes(federation: FederationOptions): Plugin {
  const aliases = new Set(Object.keys(federation.remotes))
  const importRemotePath = runtimeModulePath('importRemote')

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

            const request = staticRequest(node.source)
            if (request === undefined || !isRemoteRequest(request)) {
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
