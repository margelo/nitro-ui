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
  /** Reads the public environment from this file instead of the `.env` files in the app root. */
  envFile?: string
}

// The dev server sends this before the app bundle.
export function bundleDevClient(file?: string) {
  // The dev client is framework code, so the app's `.env` values stay out of it.
  return buildBundle(buildOptions(resolve(import.meta.dir, 'client/index.ts'), {}, false), file)
}

export function bundle(entry: string, file?: string, options: BundleOptions = {}) {
  return buildBundle(buildOptions(entry, options), file)
}

function buildBundle(input: RolldownOptions, file: string | undefined) {
  return build({
    ...input,
    write: Boolean(file),
    output: {
      file,
      format: 'iife',
      name: 'NitroExample',
    },
  })
}
