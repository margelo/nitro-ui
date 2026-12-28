import { mkdir, readFile, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { linkPath, writeChanged } from './files'
import { nativePackages } from './nativePackages'
import { packageDirectory } from './packageDirectory'
import { hermesManifest } from './prebuilt'
import { prepareNitroCore } from './prepareNitroCore'

export async function linkNativePackages(options: {
  directory: string
  frameworkDirectory: string
  moduleNames: string[]
  /** Links the prebuilt Hermes XCFramework in place of compiling the Hermes sources. */
  prebuiltHermes: boolean
}): Promise<void> {
  const { directory, frameworkDirectory, moduleNames, prebuiltHermes } = options
  await mkdir(directory, { recursive: true })
  const expected = new Set(['nitro-core', ...moduleNames])
  for (const item of nativePackages) {
    expected.add(item.name)
    const source = packageDirectory(item.name, frameworkDirectory)
    for (const file of item.files) {
      const sourcePath = join(source, file)
      const destination = join(directory, item.name, file)
      if (file === 'Package.swift') {
        const manifest = await readFile(sourcePath, 'utf8')
        const contents = item.name === 'nitro-hermes' ? hermesManifest(manifest, prebuiltHermes) : manifest
        await writeChanged(destination, contents)
      } else {
        await linkPath(destination, sourcePath)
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
