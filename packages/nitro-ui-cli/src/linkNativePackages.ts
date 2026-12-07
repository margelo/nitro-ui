import { mkdir, readFile, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { isMissingFile, linkPath, writeChanged } from './files'
import type { HermesBuild } from './hermesPrebuilt'
import { nativePackages } from './nativePackages'
import { packageDirectory } from './packageDirectory'
import { prepareNitroCore } from './prepareNitroCore'

export async function linkNativePackages(options: {
  directory: string
  frameworkDirectory: string
  moduleNames: string[]
  hermes: HermesBuild
}): Promise<void> {
  const { directory, frameworkDirectory, moduleNames, hermes } = options
  await mkdir(directory, { recursive: true })
  const expected = new Set(['nitro-core', ...moduleNames])
  for (const item of nativePackages) {
    expected.add(item.name)
    const source = packageDirectory(item.name, frameworkDirectory)
    if (item.name === 'nitro-hermes' && hermes.kind === 'prebuilt') {
      await linkPrebuiltHermes(join(directory, item.name), source, hermes.directory)
      continue
    }
    if (item.name === 'nitro-hermes') await removeOtherEntries(join(directory, item.name), item.files)
    for (const file of item.files) {
      const sourcePath = join(source, file)
      const destination = join(directory, item.name, file)
      if (file === 'Package.swift') {
        const contents = await readFile(sourcePath, 'utf8')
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

/** Links the prebuilt manifest, the headers, and nitro-hermes-apple's libraries. */
async function linkPrebuiltHermes(destination: string, source: string, prebuilt: string): Promise<void> {
  const manifest = await readFile(join(source, 'Package.prebuilt.swift'), 'utf8')
  await writeChanged(join(destination, 'Package.swift'), manifest)
  // nitro-ui-layout compiles Static Hermes output against Generated/include and hermes/include.
  const links = ['Modules', 'Stubs', 'Generated', 'hermes']
  await removeOtherEntries(destination, ['Package.swift', 'Prebuilt', ...links])
  for (const link of links) await linkPath(join(destination, link), join(source, link))
  await linkPath(join(destination, 'Prebuilt'), join(prebuilt, 'Prebuilt'))
}

/** Removes what the other Hermes build mode linked. */
async function removeOtherEntries(directory: string, keep: string[]): Promise<void> {
  const expected = new Set(keep)
  let entries: string[]
  try {
    entries = await readdir(directory)
  } catch (error) {
    if (isMissingFile(error)) return
    throw error
  }
  for (const entry of entries) {
    if (entry.startsWith('.') || expected.has(entry)) continue
    await rm(join(directory, entry), { recursive: true, force: true })
  }
}
