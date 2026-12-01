import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

export function packageDirectory(name: string, from: string): string {
  const anchor = join(from, 'package.json')
  const require = createRequire(anchor)
  const manifest = require.resolve(`${name}/package.json`)
  return dirname(manifest)
}

export async function readPackageManifest(path: string): Promise<unknown> {
  const contents = await readFile(path, 'utf8')
  return Bun.JSONC.parse(contents)
}
