import { createPublicKey } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { BundlerPluginContext } from 'nitro-ui-bundler'
import { walk } from 'oxc-walker'
import { RolldownMagicString, type Plugin } from 'rolldown'
import { z } from 'zod'
import { configuredRemotes, importRemotes } from './importRemotes'
import { findLockfile, packageName, packageVersion, runtimeModulePath, sharedSettings, sharedSpecifiers, type FederationOptions } from './shared'

const initSpecifier = 'nitro-ui-mf:init'
// The `.mjs` extension gives the module Node's CommonJS interop: `default` of a CommonJS namespace is its
// module.exports, even when it sets `__esModule`, so remotes get the same exports as from their own copy.
const initId = '\0nitro-ui-mf:init.mjs'

function exactPath(paths: Iterable<string>): RegExp {
  const escaped = [...paths].map((path) => path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(`^(?:${escaped.join('|')})$`)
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
  const remotes = configuredRemotes(federation)
  const entries = new Set([context.entry, realpathSync(context.entry)])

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

        const version = await packageVersion(resolved.id, name, (path) => this.addWatchFile(path))
        imports.push(`import * as shared${index} from ${JSON.stringify(specifier)}`)
        const singleton = sharedSettings(federation, specifier).singleton
        shared.push(`  ${JSON.stringify(specifier)}: { version: ${JSON.stringify(version)}, module: shared${index}, singleton: ${singleton} },`)
      }

      // An install that replaces a shared package changes the lockfile, so the dev server shares the new version.
      const lockfile = await findLockfile(context.root)
      if (lockfile !== undefined) {
        this.addWatchFile(lockfile)
      }

      // The shared packages come first, so nitro-ui-runtime installs its globals before Module Federation starts.
      imports.push(`import { Platform } from "nitro-ui-core"`)
      imports.push(`import { initFederation } from ${JSON.stringify(runtimeModulePath('initFederation'))}`)

      const runtimePlugins: string[] = []

      for (const [index, entry] of federation.runtimePlugins.entries()) {
        const [specifier, options] = typeof entry === 'string' ? [entry, undefined] : entry

        // The init module's imports resolve from the entry, so a path relative to the app's root becomes absolute.
        const source = specifier.startsWith('.') ? resolve(context.root, specifier) : specifier
        imports.push(`import runtimePlugin${index} from ${JSON.stringify(source)}`)

        const optionsCode = options === undefined ? 'undefined' : JSON.stringify(options)
        runtimePlugins.push(`    { specifier: ${JSON.stringify(specifier)}, create: runtimePlugin${index}, options: ${optionsCode} },`)
      }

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
        `  runtimePlugins: [`,
        ...runtimePlugins,
        `  ],`,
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
    importRemotes(federation, runtimeModulePath('importRemote')),
    removeFederationImports(),
  ]
}
