import { resolve } from 'node:path'
import { build } from 'rolldown'
import type { WebAssetFile } from './assets'
import { webBuildOptions } from './options'

/** Bundles the browser dev client, which loads before the app and applies hot updates. */
export async function bundleWebDevClient(): Promise<string> {
  const files = new Map<string, WebAssetFile>()
  const result = await build({
    ...webBuildOptions(resolve(import.meta.dir, '../client-web/index.ts'), 'development', files, false),
    write: false,
    output: { format: 'iife', name: 'ReactNitroDevClient' },
  })
  const code = result.output[0]?.code
  if (code === undefined) throw new Error('The web dev client bundle is empty.')
  return code
}
