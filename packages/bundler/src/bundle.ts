import { resolve } from 'node:path'
import { build, type RolldownOptions } from 'rolldown'
import type { BundlePlatform } from './inlinePlatform'
import { buildOptions } from './buildOptions'

export type BundleMode = 'development' | 'production'

/** Controls a {@linkcode bundle} build and its generated native resources. */
export interface BundleOptions {
  /** Selects React's build. Defaults to development. */
  mode?: BundleMode
  /** Output directory for the generated .xcassets catalog. Replaced on each build. */
  assetCatalog?: string
  /** Generated Android inputs for native resource packaging. Replaced on each build. */
  androidAssetsDirectory?: string
  /** Keeps only this platform's values from `Platform.select` calls. */
  platform?: BundlePlatform
}

// React DevTools' backend is a browser bundle. It reads `self` while loading, and other browser
// globals only on web-only or guarded paths. Replacing them at build time keeps them out of the
// app's global scope, which would otherwise differ between development and release, and lets
// Hermes compile the client without undeclared-variable warnings.
const devClientGlobals = {
  self: 'globalThis',
  window: 'globalThis',
  'navigator.userAgent': '""',
  localStorage: 'globalThis.localStorage',
  sessionStorage: 'globalThis.sessionStorage',
  requestAnimationFrame: 'globalThis.requestAnimationFrame',
  cancelAnimationFrame: 'globalThis.cancelAnimationFrame',
  Node: 'globalThis.Node',
  CSSStyleRule: 'globalThis.CSSStyleRule',
}

// The dev server sends this before the app bundle.
export function bundleDevClient(file?: string) {
  return buildScript(buildOptions(resolve(import.meta.dir, 'client/index.ts'), {}, devClientGlobals), file)
}

export function bundle(entry: string, file?: string, options: BundleOptions = {}) {
  return buildScript(buildOptions(entry, options), file)
}

function buildScript(input: RolldownOptions, file: string | undefined) {
  return build({
    ...input,
    write: Boolean(file),
    output: {
      file: file,
      format: 'iife',
      name: 'NitroExample',
    },
  })
}
