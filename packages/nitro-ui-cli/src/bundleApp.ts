import { dirname, join, resolve } from 'node:path'
import { bundle } from 'nitro-ui-bundler'
import { bundleRelease, bundleStaticFramework } from 'nitro-ui-bundler/release'
import { bundleAndroidWidgets } from './androidWidgets'
import { readAppConfig } from './appConfig'
import { writeChanged } from './files'
import { platformSchema } from './upgrade'
import { updateXcodeSettings, xcodeEnvFile } from './xcodeSettings'

export async function bundleApp(options: {
  root: string
  release: boolean
  output: string | undefined
  entry: string | undefined
  assetCatalog: string | undefined
  androidAssetsDirectory: string | undefined
  staticFrameworkOutput?: string
  sourceMapOutput?: string
  platform: string | undefined
  xcode: boolean
  envFile: string | undefined
}): Promise<void> {
  const { root, release, output, entry, assetCatalog, androidAssetsDirectory, staticFrameworkOutput, sourceMapOutput, xcode, envFile } = options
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
    if (sourceMapOutput !== undefined) throw new Error('Xcode sets the source map output in DERIVED_FILE_DIR.')
    if (androidAssetsDirectory !== undefined) throw new Error('Select one native asset output: --asset-catalog or --android-assets-dir.')
    const frameworkSource = join(derivedFiles, 'NitroUIFramework.c')
    const assetCatalogPath = join(derivedFiles, 'NitroUIImages.xcassets')
    const selectedEnvFile = envFile ?? xcodeEnvFile(process.env)
    await updateXcodeSettings(root, selectedEnvFile, process.env)
    if (process.env.CONFIGURATION === 'Debug') {
      const destination = join(directory, resources, 'main.js')
      await writeChanged(frameworkSource, '')
      await bundle(entryPath, destination, { assetCatalog: assetCatalogPath, platform: 'ios', reactCompiler: reactCompiler, appPlugins: appPlugins, envFile: selectedEnvFile })
    } else {
      const destination = join(directory, resources, 'main.hbc')
      await bundleStaticFramework(entryPath, destination, frameworkSource, assetCatalogPath, 'ios', reactCompiler, appPlugins, join(derivedFiles, 'main.hbc.map'), selectedEnvFile)
    }
    return
  }

  if (sourceMapOutput !== undefined && (release === false || staticFrameworkOutput === undefined)) throw new Error('--sourcemap-output requires a Release bundle with --static-framework-output.')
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
    await bundleStaticFramework(entryPath, destination, frameworkSource, androidAssetsPath, 'android', reactCompiler, appPlugins, sourceMapOutput === undefined ? undefined : resolve(root, sourceMapOutput), envFile)
  } else if (release) {
    await bundleRelease(entryPath, destination, assetCatalogPath, androidAssetsPath, platform, reactCompiler, appPlugins, envFile)
  } else {
    await bundle(entryPath, destination, { assetCatalog: assetCatalogPath, androidAssetsDirectory: androidAssetsPath, platform: platform, reactCompiler: reactCompiler, appPlugins: appPlugins, envFile: envFile })
  }  // Only Gradle packages Android assets.
  if (platform === 'android' && androidAssetsPath !== undefined) {
    await bundleAndroidWidgets({ root: root, config: config, assetsDirectory: dirname(destination), release: release, envFile: envFile })
  }
}
