import { join, resolve } from 'node:path'
import { bundle } from 'react-nitro-bundler'
import { bundleRelease, bundleStaticFramework } from 'react-nitro-bundler/release'
import { readAppConfig } from './appConfig'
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
  const platform = platformSchema.optional().parse(options.platform)
  let entryPath: string
  if (entry === undefined) {
    const config = await readAppConfig(root)
    entryPath = resolve(root, config.entry)
  } else {
    entryPath = resolve(root, entry)
  }
  if (xcode) {
    const directory = process.env.TARGET_BUILD_DIR
    const resources = process.env.UNLOCALIZED_RESOURCES_FOLDER_PATH
    const derivedFiles = process.env.DERIVED_FILE_DIR
    if (directory === undefined || resources === undefined || derivedFiles === undefined) throw new Error('The --xcode option requires an Xcode build environment.')
    if (androidAssetsDirectory !== undefined) throw new Error('Select one native asset output: --asset-catalog or --android-assets-dir.')
    const frameworkSource = join(derivedFiles, 'ReactNitroFramework.c')
    const assetCatalogPath = join(derivedFiles, 'ReactNitroImages.xcassets')
    if (process.env.CONFIGURATION === 'Debug') {
      const destination = join(directory, resources, 'main.js')
      await writeChanged(frameworkSource, '')
      await bundle(entryPath, destination, { assetCatalog: assetCatalogPath, platform: 'ios' })
    } else {
      const destination = join(directory, resources, 'main.hbc')
      await bundleStaticFramework(entryPath, destination, frameworkSource, assetCatalogPath)
    }
    return
  }

  if (output === undefined) throw new Error('Specify --output or --xcode.')
  const destination = resolve(root, output)
  let assetCatalogPath: string | undefined
  if (assetCatalog !== undefined) assetCatalogPath = resolve(root, assetCatalog)
  let androidAssetsPath: string | undefined
  if (androidAssetsDirectory !== undefined) androidAssetsPath = resolve(root, androidAssetsDirectory)
  if (release) {
    await bundleRelease(entryPath, destination, assetCatalogPath, androidAssetsPath, platform)
  } else {
    await bundle(entryPath, destination, { assetCatalog: assetCatalogPath, androidAssetsDirectory: androidAssetsPath, platform: platform })
  }
}
