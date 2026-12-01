import react from '@vitejs/plugin-react'
import { parseSync } from 'rolldown/utils'

/** Runs the React Compiler on the app's own code. It skips files in node_modules. */
export function reactCompiler() {
  return react({ compiler: true }).map((plugin) => {
    if (plugin.name !== 'vite:react-compiler') return plugin
    const { transform } = plugin
    if (typeof transform !== 'object') throw new Error('Expected the React Compiler plugin to filter its transform.')
    const { handler } = transform
    return {
      ...plugin,
      transform: {
        ...transform,
        async handler(this: ThisParameterType<typeof handler>, ...args: Parameters<typeof handler>) {
          try {
            return await handler.apply(this, args)
          } catch (error) {
            // The compiler plugin reports a file that doesn't parse without its location.
            // Skipping it lets the bundler parse the file and report the syntax error where it is.
            const [code, id] = args
            const parse = parseSync(id.split('?')[0]!, code, { showSemanticErrors: true })
            if (parse.errors.length > 0) return
            throw error
          }
        },
      },
    }
  })
}
