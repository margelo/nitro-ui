import { join, resolve } from 'node:path'
import { bundle } from 'react-nitro-bundler'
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
  staticFrameworkOutput?: string
  platform: string | undefined
  xcode: boolean
}): Promise<void> {
  const { root, release, output, entry, assetCatalog, androidAssetsDirectory, staticFrameworkOutput, xcode } = options
  if (options.platform === 'web') {
    await bundleWebApp(root, entry, output, release)
    return
  }
  const { bundleRelease, bundleStaticFramework } = await import('react-nitro-bundler/release')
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
    if (staticFrameworkOutput !== undefined) throw new Error('Xcode sets the native framework output in DERIVED_FILE_DIR.')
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
  if (staticFrameworkOutput !== undefined) {
    if (release === false || platform !== 'android' || androidAssetsPath === undefined || assetCatalogPath !== undefined) {
      throw new Error('--static-framework-output requires an Android Release bundle with --android-assets-dir.')
    }
    const frameworkSource = resolve(root, staticFrameworkOutput)
    await bundleStaticFramework(entryPath, destination, frameworkSource, androidAssetsPath, 'android')
  } else if (release) {
    await bundleRelease(entryPath, destination, assetCatalogPath, androidAssetsPath, platform)
  } else {
    await bundle(entryPath, destination, { assetCatalog: assetCatalogPath, androidAssetsDirectory: androidAssetsPath, platform: platform })
  }
}

async function bundleWebApp(root: string, entry: string | undefined, output: string | undefined, release: boolean): Promise<void> {
  if (output === undefined) throw new Error('Specify --output <directory> for a web bundle.')
  const config = await readAppConfig(root)
  const entryPath = resolve(root, entry ?? config.entry)
  const { bundleWeb } = await import('react-nitro-bundler/web')
  const result = await bundleWeb(entryPath, resolve(root, output), { title: config.name, mode: release ? 'production' : 'development', sourcemap: release === false })
  console.log(`Built ${result.files.length} files into ${resolve(root, output)}. Entry: ${result.entry}`)
}
