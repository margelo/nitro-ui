import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { ScopeTracker, walk } from 'oxc-walker'
import { RolldownMagicString, type Plugin } from 'rolldown'
import type { ESTree } from 'rolldown/utils'
import type { BundleMode } from './bundle'

const prefix = 'NITRO_PUBLIC_'

/**
 * Reads the `NITRO_PUBLIC_` variables of a build from the app folder's .env files. Later files win, and the shell's environment wins over all of them.
 *
 * Bun loads `.env`, `.env.local` and `.env.development` (or `.env.$NODE_ENV`) into `process.env` when it starts in the app folder, and passes
 * them on to Xcode and Gradle. A value that matches one of the app's files came from that file, not the shell, so it doesn't override the files of this mode.
 */
export function readPublicEnv(root: string, mode: BundleMode): Record<string, string> {
  const files = new Map<string, Record<string, string | undefined>>()
  for (const name of ['.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local']) {
    const path = join(root, name)
    if (existsSync(path)) files.set(name, parseEnv(readFileSync(path, 'utf8')))
  }
  const values: Record<string, string> = {}
  for (const name of ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`]) {
    for (const [key, value] of Object.entries(files.get(name) ?? {})) {
      if (key.startsWith(prefix) && value !== undefined) values[key] = value
    }
  }
  for (const [key, value] of Object.entries(process.env)) {
    if (!key.startsWith(prefix) || value === undefined) continue
    if (files.values().some(file => file[key] === value)) continue
    values[key] = value
  }
  return values
}

// Replaces `process.env.NITRO_PUBLIC_*` with the variable's value, or `undefined` when it isn't set. The app has no `process` at runtime.
export function inlinePublicEnv(values: Record<string, string>): Plugin {
  return {
    name: 'inline-public-env',
    transform: {
      filter: { code: prefix, moduleType: ['js', 'jsx', 'ts', 'tsx'] },
      handler(code, _id, meta) {
        let program: ESTree.Program
        try {
          program = this.parse(code, { lang: meta.moduleType as 'js' | 'jsx' | 'ts' | 'tsx' })
        } catch {
          // Rolldown parses the module next and reports the syntax error with its location.
          return null
        }
        const context = this
        const output = new RolldownMagicString(code)
        const scopes = new ScopeTracker({ preserveExitedScopes: true })
        // The first walk collects every declaration, so a `var` declared later already counts.
        walk(program, { scopeTracker: scopes })
        scopes.freeze()
        walk(program, {
          scopeTracker: scopes,
          enter(node, parent) {
            const name = publicEnvName(node)
            // A parameter or variable named `process` isn't the environment.
            if (name === undefined || scopes.getDeclaration('process') !== null) return
            const written = (parent?.type === 'AssignmentExpression' && parent.left === node) || parent?.type === 'UpdateExpression'
            if (written) context.error(`process.env.${name} is replaced when the app is built and can't be assigned. Use a local variable instead.`, node.start)
            const value = values[name]
            // `(void 0)` can't be hidden by a local named `undefined`, and stays valid before `**` or `.`.
            output.overwrite(node.start, node.end, value === undefined ? '(void 0)' : JSON.stringify(value))
          },
        })
        if (!output.hasChanged()) return null
        return { code: output }
      },
    },
  }
}

// The variable name of a `process.env.NITRO_PUBLIC_*` expression.
function publicEnvName(node: ESTree.Node) {
  if (node.type !== 'MemberExpression' || node.computed || node.property.type !== 'Identifier') return undefined
  if (!node.property.name.startsWith(prefix)) return undefined
  const env = node.object
  if (env.type !== 'MemberExpression' || env.computed || env.property.type !== 'Identifier' || env.property.name !== 'env') return undefined
  if (env.object.type !== 'Identifier' || env.object.name !== 'process') return undefined
  return node.property.name
}
