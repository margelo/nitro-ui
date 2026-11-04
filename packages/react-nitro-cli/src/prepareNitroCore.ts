import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { linkDirectory, writeChanged } from './files'

export async function prepareNitroCore(options: {
  directory: string
  source: string
  manifest: string | undefined
}): Promise<void> {
  const { directory, source, manifest } = options
  const nativeSource = join(source, 'native')
  const destination = join(directory, 'native')
  await linkDirectory(destination, nativeSource)
  if (manifest !== undefined) {
    const contents = await readFile(manifest, 'utf8')
    const path = join(directory, 'Package.swift')
    await writeChanged(path, contents)
  }
}
