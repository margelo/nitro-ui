import { isBuiltin } from 'node:module'
import { walk } from 'oxc-walker'
import { RolldownMagicString, type Plugin } from 'rolldown'

const missingNodeModule = '\0missing-node-module:'

type ScriptType = 'js' | 'jsx' | 'ts' | 'tsx'

function isScriptType(type: string): type is ScriptType {
  return type === 'js' || type === 'jsx' || type === 'ts' || type === 'tsx'
}

/**
 * Makes dynamic imports that can never load reject when they run, instead of breaking the bundle.
 * Packages use them to reach code for another runtime, usually behind a check that is false here.
 *
 * - Hermes can't parse `import()`, and a bundle has no module loader, so `import(specifier)` with a
 *   specifier chosen at runtime becomes a rejected promise. Rolldown's dev runtime has such calls
 *   for lazy chunks, which our dev server doesn't use.
 * - Hermes has no Node modules, so `import('node:fs')` loads a module that throws. A static import
 *   of a Node module still fails the build.
 */
export function rejectUnloadableImports(): Plugin {
  return {
    name: 'reject-unloadable-imports',
    async resolveId(source, importer, options) {
      if (options.kind !== 'dynamic-import' || !isBuiltin(source)) return null
      // An installed package or an app plugin can still provide the module.
      const resolved = await this.resolve(source, importer, { kind: options.kind, skipSelf: true })
      return resolved ?? `${missingNodeModule}${source}`
    },
    load(id) {
      if (!id.startsWith(missingNodeModule)) return null
      const name = id.slice(missingNodeModule.length)
      const message = JSON.stringify(`Cannot find module '${name}'. Node modules are not available in NitroUI.`)
      return `throw new Error(${message})`
    },
    transform: {
      filter: { code: 'import(' },
      handler(code, _id, meta) {
        if (!isScriptType(meta.moduleType)) return null
        const program = this.parse(code, { lang: meta.moduleType })
        const output = new RolldownMagicString(code)
        walk(program, {
          enter(node) {
            if (node.type !== 'ImportExpression') return
            const { source } = node
            // Rolldown resolves these and puts the module in the bundle.
            if (source.type === 'Literal' || (source.type === 'TemplateLiteral' && source.expressions.length === 0)) return
            output.overwrite(node.start, source.start, 'Promise.reject(new Error("Cannot find module \'" + String(')
            output.overwrite(source.end, node.end, ') + "\'. NitroUI cannot import a module chosen at runtime."))')
          },
        })
        return output.hasChanged() ? { code: output } : null
      },
    },
  }
}
