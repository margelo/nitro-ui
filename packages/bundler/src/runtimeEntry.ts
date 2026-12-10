import { resolve } from 'node:path'
import type { Plugin } from 'rolldown'

const entryId = '\0nitro-ui-entry'

/**
 * Builds from an entry that evaluates `nitro-ui-runtime` before the app's own entry, so `console`, timers and the
 * other runtime globals exist while the app's modules run their top-level code. The dev client installs the runtime
 * before the app bundle runs, so this is only needed for bundles that run on their own, such as Release bundles.
 * An entry that can't resolve the runtime is built as it is.
 */
export function runtimeEntry(entry: string): { input: string; plugin: Plugin } {
  // A relative entry resolves from the working directory, as it does when it is the input itself.
  const entryPath = resolve(entry)
  return {
    input: entryId,
    plugin: {
      name: 'nitro-ui-runtime-entry',
      async resolveId(source, importer, options) {
        if (source === entryId) return entryId
        if (importer !== entryId) return null
        // The virtual entry has no directory of its own, so its imports resolve from the app's entry.
        return this.resolve(source, entryPath, { ...options, skipSelf: true })
      },
      async load(id) {
        if (id !== entryId) return null
        const app = await this.resolve(entryPath)
        if (app === null) throw new Error(`Could not resolve the app entry ${entry}.`)
        // Re-export the app's entry so its exports stay in the bundle, as they do when it is the input itself.
        const info = await this.load(app)
        const source = JSON.stringify(app.id)
        const lines = [`export * from ${source}`]
        if (info.exports.includes('default')) lines.push(`export { default } from ${source}`)
        const runtime = await this.resolve('nitro-ui-runtime', entryPath)
        if (runtime !== null) lines.unshift(`import 'nitro-ui-runtime'`)
        return lines.join('\n')
      },
    },
  }
}
