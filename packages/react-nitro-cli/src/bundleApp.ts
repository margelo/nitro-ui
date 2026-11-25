import { join, resolve } from 'node:path'
import { bundle } from 'react-nitro-bundler'
import { bundleRelease, bundleStaticFramework } from 'react-nitro-bundler/release'
import { readAppConfig, readStaticFrameworkOptIn } from './appConfig'
import { writeChanged } from './files'
import { platformSchema } from './upgrade'

export async function bundleApp(options: {
  root: string
  release: boolean
  output: string | undefined
  entry: string | undefined
  assetCatalog: string | undefined
  androidAssetsDirectory: string | undefined
  platform: string | undefined
  xcode: boolean
}): Promise<void> {
  const { root, release, output, entry, assetCatalog, androidAssetsDirectory, xcode } = options
  let platform = platformSchema.optional().parse(options.platform)
  let staticFramework = false
  let entryPath: string
  if (entry === undefined) {
    const config = await readAppConfig(root)
    entryPath = resolve(root, config.entry)
    staticFramework = config.ios.staticFramework
  } else {
    entryPath = resolve(root, entry)
  }
  let destination: string
  let assetCatalogPath: string | undefined
  let production = release
  if (xcode) {
    const directory = process.env.TARGET_BUILD_DIR
    const resources = process.env.UNLOCALIZED_RESOURCES_FOLDER_PATH
    const derivedFiles = process.env.DERIVED_FILE_DIR
    if (directory === undefined || resources === undefined || derivedFiles === undefined) throw new Error('The --xcode option requires an Xcode build environment.')
    production = process.env.CONFIGURATION !== 'Debug'
    const filename = production ? 'main.hbc' : 'main.js'
    destination = join(directory, resources, filename)
    assetCatalogPath = join(derivedFiles, 'ReactNitroImages.xcassets')
    platform = 'ios'
    const frameworkSource = join(derivedFiles, 'ReactNitroFramework.c')
    const variables = Object.keys(process.env)
    const declaresSource = variables.some((name) => {
      const isOutput = /^SCRIPT_OUTPUT_FILE_\d+$/.test(name)
      return isOutput && process.env[name] === frameworkSource
    })
    if (production && entry !== undefined) staticFramework = await readStaticFrameworkOptIn(root)
    if (production && staticFramework) {
      if (declaresSource === false) {
        const guide = resolve(import.meta.dir, '../upgrades/static-framework-ios.md')
        throw new Error(`ios.staticFramework requires ReactNitroFramework.c in the Xcode bundle phase outputs and app target sources. See ${guide}`)
      }
      if (androidAssetsDirectory !== undefined) throw new Error('Select one native asset output: --asset-catalog or --android-assets-dir.')
      await bundleStaticFramework(entryPath, destination, frameworkSource, assetCatalogPath)
      return
    }
    if (declaresSource) await writeChanged(frameworkSource, '')
  } else {
    if (output === undefined) throw new Error('Specify --output or --xcode.')
    destination = resolve(root, output)
    if (assetCatalog === undefined) {
      assetCatalogPath = undefined
    } else {
      assetCatalogPath = resolve(root, assetCatalog)
    }
  }
  let androidAssetsPath: string | undefined
  if (androidAssetsDirectory === undefined) {
    androidAssetsPath = undefined
  } else {
    androidAssetsPath = resolve(root, androidAssetsDirectory)
  }
  if (production) {
    await bundleRelease(entryPath, destination, assetCatalogPath, androidAssetsPath, platform)
  } else {
    await bundle(entryPath, destination, { assetCatalog: assetCatalogPath, androidAssetsDirectory: androidAssetsPath, platform: platform })
  }
}
