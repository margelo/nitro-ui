import { dirname, join, resolve } from 'node:path'
import { bundle } from 'nitro-ui-bundler'
import { bundleRelease, bundleStaticFramework } from 'nitro-ui-bundler/release'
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
  bundleAssetsDirectory?: string
  staticFrameworkOutput?: string
  platform: string | undefined
  xcode: boolean
}): Promise<void> {
  const { root, release, output, entry, assetCatalog, androidAssetsDirectory, bundleAssetsDirectory, staticFrameworkOutput, xcode } = options
  const platform = platformSchema.optional().parse(options.platform)
  const config = await readAppConfig(root)
  const entryPath = resolve(root, entry ?? config.entry)
  const { reactCompiler } = config
  const appPlugins = { root: root, entries: config.bundler.plugins }
  if (xcode) {
    const directory = process.env.TARGET_BUILD_DIR
    const resources = process.env.UNLOCALIZED_RESOURCES_FOLDER_PATH
    const derivedFiles = process.env.DERIVED_FILE_DIR
    if (directory === undefined || resources === undefined || derivedFiles === undefined) throw new Error('The --xcode option requires an Xcode build environment.')
    if (staticFrameworkOutput !== undefined) throw new Error('Xcode sets the native framework output in DERIVED_FILE_DIR.')
    if (bundleAssetsDirectory !== undefined) throw new Error('An Xcode build packages images in its asset catalog, so it takes no --bundle-assets-dir.')
    if (androidAssetsDirectory !== undefined) throw new Error('Select one native asset output: --asset-catalog or --android-assets-dir.')
    const frameworkSource = join(derivedFiles, 'NitroUIFramework.c')
    const assetCatalogPath = join(derivedFiles, 'NitroUIImages.xcassets')
    if (process.env.CONFIGURATION === 'Debug') {
      const destination = join(directory, resources, 'main.js')
      await writeChanged(frameworkSource, '')
      await bundle(entryPath, destination, { assetCatalog: assetCatalogPath, platform: 'ios', reactCompiler: reactCompiler, appPlugins: appPlugins })
    } else {
      const destination = join(directory, resources, 'main.hbc')
      await bundleStaticFramework(entryPath, destination, frameworkSource, assetCatalogPath, 'ios', reactCompiler, appPlugins)
    }
    return
  }

  if (output === undefined) throw new Error('Specify --output or --xcode.')
  const destination = resolve(root, output)
  let assetCatalogPath: string | undefined
  if (assetCatalog !== undefined) assetCatalogPath = resolve(root, assetCatalog)
  let androidAssetsPath: string | undefined
  if (androidAssetsDirectory !== undefined) androidAssetsPath = resolve(root, androidAssetsDirectory)
  let bundleAssetsPath: string | undefined
  if (bundleAssetsDirectory !== undefined) bundleAssetsPath = resolve(root, bundleAssetsDirectory)
  if (bundleAssetsPath !== undefined && bundleAssetsPath !== join(dirname(destination), 'assets')) {
    throw new Error('--bundle-assets-dir must be the assets directory next to --output, where the bundle loads its images.')
  }
  if (staticFrameworkOutput !== undefined) {
    const nativeAssetsPath = platform === 'ios' ? assetCatalogPath : androidAssetsPath
    const otherAssetsPath = platform === 'ios' ? androidAssetsPath : assetCatalogPath
    if (release === false || platform === undefined || nativeAssetsPath === undefined || otherAssetsPath !== undefined) {
      throw new Error('--static-framework-output requires a Release bundle with --platform, and --asset-catalog on iOS or --android-assets-dir on Android.')
    }
    const frameworkSource = resolve(root, staticFrameworkOutput)
    await bundleStaticFramework(entryPath, destination, frameworkSource, nativeAssetsPath, platform, reactCompiler, appPlugins, bundleAssetsPath)
  } else if (release) {
    await bundleRelease(entryPath, destination, assetCatalogPath, androidAssetsPath, platform, reactCompiler, appPlugins, bundleAssetsPath)
  } else {
    await bundle(entryPath, destination, { assetCatalog: assetCatalogPath, androidAssetsDirectory: androidAssetsPath, bundleAssetsDirectory: bundleAssetsPath, platform: platform, reactCompiler: reactCompiler, appPlugins: appPlugins })
  }
}
