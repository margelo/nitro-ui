import { createRequire } from 'node:module'
import { dirname } from 'node:path'

const require = createRequire(import.meta.url)

export function packageDirectory(name: string): string {
  const manifest = require.resolve(`${name}/package.json`)
  return dirname(manifest)
}
