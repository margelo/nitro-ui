import { walk } from 'oxc-walker'
import { RolldownMagicString, type Plugin } from 'rolldown'

// Hermes can't parse `import()`. Rolldown's dev runtime only calls it to load lazy chunks, which our dev server doesn't use.
export function removeRuntimeImports(): Plugin {
  return {
    name: 'remove-runtime-imports',
    transform: {
      filter: { id: /[\\/]rolldown[\\/]dist[\\/]experimental-runtime\.mjs$/, code: 'import(' },
      handler(code) {
        const program = this.parse(code, { lang: 'js' })
        const output = new RolldownMagicString(code)
        walk(program, {
          enter(node) {
            if (node.type === 'ImportExpression') output.overwrite(node.start, node.end, 'Promise.reject(new Error("React Nitro doesn\'t load lazy chunks."))')
          },
        })
        return { code: output }
      },
    },
  }
}
