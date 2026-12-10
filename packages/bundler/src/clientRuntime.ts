import type { Plugin } from 'rolldown'

const stubId = '\0client-runtime'

/**
 * The module that stands in for nitro-ui-runtime in app.js. It takes the runtime's exports from the dev client's copy,
 * which the client publishes on `globalThis.__nitroUIRuntime`.
 * @param source The runtime entry's source. Its exports must be named: `export *` hides the names this module needs.
 */
export function runtimeStub(source: string): string {
  if (/^\s*export\s*\*\s*from\b/m.test(source)) {
    throw new Error('nitro-ui-runtime must name each export, so the dev server can pass the dev client\'s copies to app.js.')
  }
  const { exports } = new Bun.Transpiler({ loader: 'ts' }).scan(source)
  const named = exports.filter((name) => name !== 'default')
  let stub = 'const runtime = globalThis.__nitroUIRuntime\n'
  if (named.length > 0) stub += `export const { ${named.join(', ')} } = runtime\n`
  if (exports.includes('default')) stub += 'export default runtime.default\n'
  return stub
}

/**
 * The dev client installs nitro-ui-runtime before app.js runs. A second copy in app.js would replace the client's
 * console and keep state of its own, such as the patterns `ignoreLogs()` adds. So app.js imports the runtime from
 * a stub with the same exports, which reads them from the client's copy.
 * @param runtimeEntry The runtime's entry file, read each time app.js loads it so the stub follows its exports.
 */
export function clientRuntime(runtimeEntry = Bun.resolveSync('nitro-ui-runtime', import.meta.dir)): Plugin {
  return {
    name: 'client-runtime',
    resolveId(source) {
      return source === 'nitro-ui-runtime' ? stubId : null
    },
    async load(id) {
      return id === stubId ? runtimeStub(await Bun.file(runtimeEntry).text()) : null
    },
  }
}
