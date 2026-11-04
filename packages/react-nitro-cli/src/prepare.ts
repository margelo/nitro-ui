import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { z } from 'zod'
import { readAppConfig } from './appConfig'
import { nativePackages } from './nativePackages'
import { packageDirectory } from './packageDirectory'
import { prepareNitroCore } from './prepareNitroCore'

const versionSchema = z.object({ version: z.string() })
const frameworkDirectory = resolve(import.meta.dir, '..')

export async function prepare(root: string, clean: boolean): Promise<void> {
  const config = await readAppConfig(root)
  const directory = join(root, '.nitro')
  const nativeDirectory = join(directory, 'native')
  const versions: Record<string, string> = {}
  const packageNames = ['react-nitro-cli', 'nitro-core']
  for (const item of nativePackages) packageNames.push(item.name)
  for (const name of packageNames) {
    const source = packageDirectory(name)
    const path = join(source, 'package.json')
    const contents: unknown = await Bun.file(path).json()
    const manifest = versionSchema.parse(contents)
    versions[name] = manifest.version
  }
  const marker = join(nativeDirectory, 'versions.json')
  const serializedVersions = JSON.stringify(versions)
  const markerExists = await Bun.file(marker).exists()
  let prepared = false
  if (markerExists && clean === false) {
    const existing = await readFile(marker, 'utf8')
    prepared = existing === serializedVersions
  }
  if (prepared === false) {
    await rm(nativeDirectory, { recursive: true, force: true })
    await mkdir(nativeDirectory, { recursive: true })
    for (const item of nativePackages) {
      const source = packageDirectory(item.name)
      for (const file of item.files) {
        const sourcePath = join(source, file)
        const destination = join(nativeDirectory, item.name, file)
        const parent = dirname(destination)
        await mkdir(parent, { recursive: true })
        await cp(sourcePath, destination, { recursive: true, dereference: true })
      }
    }
    const nitroCore = join(nativeDirectory, 'nitro-core')
    const manifest = join(frameworkDirectory, 'native/nitro-core/Package.swift')
    await prepareNitroCore(nitroCore)
    const destination = join(nitroCore, 'Package.swift')
    await cp(manifest, destination)
    await writeFile(marker, serializedVersions)
  }

  const iosDirectory = join(directory, 'ios')
  const iosSource = join(frameworkDirectory, 'ios')
  await rm(iosDirectory, { recursive: true, force: true })
  await cp(iosSource, iosDirectory, { recursive: true, force: true })
  const cli = join(frameworkDirectory, 'src/cli.ts')
  const displayName = config.displayName ?? config.name
  const escapedName = displayName.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const plistPath = join(iosDirectory, 'ReactNitro/Info.plist')
  const plist = await readFile(plistPath, 'utf8')
  const configuredPlist = plist.replace('__DISPLAY_NAME__', escapedName)
  await writeFile(plistPath, configuredPlist)
  const settings = [
    `PRODUCT_BUNDLE_IDENTIFIER = ${config.bundleIdentifier}`,
    `MARKETING_VERSION = ${config.version}`,
    `CURRENT_PROJECT_VERSION = ${config.buildNumber}`,
    `DEVELOPMENT_TEAM = ${config.developmentTeam ?? ''}`,
    `NITRO_PROJECT_ROOT = ${root}`,
    `NITRO_CLI_PATH = ${cli}`,
  ]
  const configuration = settings.join('\n')
  const configurationPath = join(iosDirectory, 'App.xcconfig')
  await writeFile(configurationPath, configuration)
  console.log(`Prepared ${config.name} in ${directory}`)
}
