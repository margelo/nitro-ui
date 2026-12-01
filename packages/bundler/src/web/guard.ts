import type { Plugin } from 'rolldown'

const firstParty = 'react-nitro-(?:renderer|core|runtime|navigation|networking|mmkv|dev|glass|harness|layout|layout-[a-z]+|hermes|yoga)'
const nativeOnly = [
  new RegExp(`[/\\\\](?:react-nitro-layout|react-nitro-layout-[a-z]+|react-nitro-hermes)[/\\\\]`),
  new RegExp(`[/\\\\]${firstParty}[/\\\\]nitrogen[/\\\\]generated[/\\\\]`),
  /[/\\]react-nitro-runtime[/\\]src[/\\](index|installGlobals|internal)\.ts$/,
  new RegExp(`[/\\\\]${firstParty}[/\\\\]src[/\\\\]specs[/\\\\].*\\.nitro\\.ts$`),
]
const stubId = '\0nitro-core-web-stub'

const stub = `
const unavailable = (name) => { throw new Error(name + ' is a native Nitro module and is not available on the web. Add a web implementation with a "web" export condition or a .web.ts file.') }
export const NitroModules = new Proxy({}, { get: (_target, property) => (...args) => unavailable(String(args[0] ?? property)) })
export class HybridObject { constructor() { unavailable(new.target.name) } }
export const Android = () => (target) => target
export const iOS = () => (target) => target
export default { NitroModules }
`

const firstPartySource = new RegExp(`[/\\\\](?:packages|node_modules)[/\\\\](?:${firstParty}|bundler|react-nitro-bundler)[/\\\\]src[/\\\\]`)

function isReactNitroPackage(path: string | undefined): boolean {
  return path !== undefined && firstPartySource.test(path)
}

/**
 * Keeps native-only modules out of web bundles. React Nitro's own packages fail the build if they reach one;
 * other Nitro modules get a stub that throws when used, with a build warning naming the importer.
 */
export function webGuard(): Plugin {
  const warned = new Set<string>()
  return {
    name: 'react-nitro-web-guard',
    resolveId(source, importer) {
      if (source !== 'nitro-core') return null
      if (isReactNitroPackage(importer)) {
        this.error(`${importer} imports nitro-core at runtime, which is not available on the web.`)
      }
      if (importer !== undefined && warned.has(importer) === false) {
        warned.add(importer)
        this.warn(`${importer} imports the native Nitro runtime. Its native modules will throw when used on the web.`)
      }
      return stubId
    },
    load(id) {
      if (id === stubId) return { code: stub, moduleSideEffects: false }
      for (const pattern of nativeOnly) {
        if (pattern.test(id)) this.error(`${id} is native-only and cannot be bundled for the web. Check the "web" export condition of the package that imports it.`)
      }
      return null
    },
  }
}
