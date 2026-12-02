import type { Plugin } from 'rolldown'
import { transform } from 'rolldown/utils'

// Takes the build's tsconfig, so app code compiles the same way in dev as in other builds.
export function refreshPlugin(tsconfig?: string): Plugin {
  return {
    name: 'nitro-react-refresh',
    async transform(source, id) {
      const path = id.replaceAll('\\', '/')
      if (path.includes('/node_modules/') === true || /\.[jt]sx?$/.test(id) === false) return
      // React uses component IDs and hook signatures to decide which state survives.
      const { code, map, errors } = await transform(id, source, {
        tsconfig: tsconfig,
        sourcemap: true,
        jsx: { runtime: 'automatic', development: true, refresh: true },
      })
      const error = errors[0]
      if (error != null) this.error(error)
      if (map == null) throw new Error('React Refresh transform did not return a source map.')
      return {
        code: `const $RefreshReg$ = (type, name) => globalThis.__reactRefresh.register(type, ${JSON.stringify(id)} + ' ' + name);\nconst $RefreshSig$ = globalThis.__reactRefresh.createSignatureFunctionForTransform;\n${code}`,
        // The two refresh declarations precede the mapped transform output.
        map: { ...map, mappings: `;;${map.mappings}` },
      }
    },
  }
}
