import { mkdir, readFile, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { linkDirectory, writeChanged } from './files'
import { nativePackages } from './nativePackages'
import { packageDirectory } from './packageDirectory'
import { prepareNitroCore } from './prepareNitroCore'

export async function linkNativePackages(options: {
  directory: string
  frameworkDirectory: string
  moduleNames: string[]
}): Promise<void> {
  const { directory, frameworkDirectory, moduleNames } = options
  await mkdir(directory, { recursive: true })
  const expected = new Set(['nitro-core', ...moduleNames])
  for (const item of nativePackages) {
    expected.add(item.name)
    const source = packageDirectory(item.name, frameworkDirectory)
    for (const file of item.files) {
      const sourcePath = join(source, file)
      const destination = join(directory, item.name, file)
      if (file === 'Package.swift') {
        const contents = await readFile(sourcePath, 'utf8')
        await writeChanged(destination, contents)
      } else {
        await linkDirectory(destination, sourcePath)
      }
    }
  }
  const nitroCore = join(directory, 'nitro-core')
  const source = packageDirectory('nitro-core', frameworkDirectory)
  const manifest = join(frameworkDirectory, 'native/nitro-core/Package.swift')
  await prepareNitroCore({ directory: nitroCore, source: source, manifest: manifest })
  const entries = await readdir(directory)
  for (const entry of entries) {
    if (expected.has(entry)) continue
    const path = join(directory, entry)
    await rm(path, { recursive: true, force: true })
  }
}
