import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { bundle } from 'nitro-ui-bundler'
import { bundleRelease, bundleStaticFramework, sha256Hex, type StaticFrameworkReleaseResult } from 'nitro-ui-bundler/release'
import { readAppConfig } from './appConfig'
import { writeChanged } from './files'
import { computeFingerprint, type FingerprintPlatform } from './fingerprint'
import { platformSchema } from './upgrade'

async function writeOTAArtifacts(params: {
  root: string
  platform: FingerprintPlatform
  bundleOutput: string
  artifactsDirectory: string
  releaseResult: StaticFrameworkReleaseResult
}): Promise<void> {
  const { root, platform, bundleOutput, artifactsDirectory, releaseResult } = params
  const embeddedSvgHashes: Array<{ name: string; sha256: string }> = []
  for (const asset of releaseResult.embeddedManifest.assets) {
    if (asset.kind === 'vector') {
      embeddedSvgHashes.push({ name: asset.name, sha256: asset.sha256 })
    }
  }
  const report = await computeFingerprint({
    root: root,
    platform: platform,
    frameworkId: releaseResult.frameworkId,
    embeddedSvgHashes: embeddedSvgHashes,
  })
  const embeddedBuildId = sha256Hex(`${report.fingerprint}:${releaseResult.launchAssetSha256}`)
  const builtAt = new Date().toISOString()
  const fingerprintPayload = `${JSON.stringify({
    ...report,
    embeddedBuildId: embeddedBuildId,
    embeddedBaseSha256: releaseResult.launchAssetSha256,
    builtAt: builtAt,
  }, undefined, 2)}\n`
  await mkdir(artifactsDirectory, { recursive: true })
  await writeFile(join(artifactsDirectory, 'fingerprint.json'), fingerprintPayload)
  // Embed fingerprint.json next to the bundle so the native binary can read its own identity at boot.
  await writeFile(join(dirname(bundleOutput), 'fingerprint.json'), fingerprintPayload)
}

export async function bundleApp(options: {
  root: string
  release: boolean
  output: string | undefined
  entry: string | undefined
  assetCatalog: string | undefined
  androidAssetsDirectory: string | undefined
  staticFrameworkOutput?: string
  sourceMapOutput?: string
  otaArtifactsDirectory?: string
  platform: string | undefined
  xcode: boolean
}): Promise<void> {
  const { root, release, output, entry, assetCatalog, androidAssetsDirectory, staticFrameworkOutput, sourceMapOutput, otaArtifactsDirectory, xcode } = options
  const platform = platformSchema.optional().parse(options.platform)
  const config = await readAppConfig(root)
  const entryPath = resolve(root, entry ?? config.entry)
  const { reactCompiler } = config
  const appPlugins = { root: root, entries: config.bundler.plugins }
  const fullSurfaceFramework = config.ota.enabled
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
    if (process.env.CONFIGURATION === 'Debug') {
      const destination = join(directory, resources, 'main.js')
      await writeChanged(frameworkSource, '')
      await bundle(entryPath, destination, { assetCatalog: assetCatalogPath, platform: 'ios', reactCompiler: reactCompiler, appPlugins: appPlugins })
    } else {
      const destination = join(directory, resources, 'main.hbc')
      let otaDir: string | undefined
      if (otaArtifactsDirectory !== undefined) {
        otaDir = resolve(root, otaArtifactsDirectory)
      } else if (config.ota.enabled) {
        otaDir = join(derivedFiles, 'ota')
      }
      const releaseResult = await bundleStaticFramework(
        entryPath,
        destination,
        frameworkSource,
        assetCatalogPath,
        'ios',
        reactCompiler,
        appPlugins,
        join(derivedFiles, 'main.hbc.map'),
        { fullSurfaceFramework: fullSurfaceFramework, otaArtifactsDirectory: otaDir },
      )
      if (otaDir !== undefined) {
        await writeOTAArtifacts({
          root: root,
          platform: 'ios',
          bundleOutput: destination,
          artifactsDirectory: otaDir,
          releaseResult: releaseResult,
        })
      }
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
    let otaDir: string | undefined
    if (otaArtifactsDirectory !== undefined) {
      otaDir = resolve(root, otaArtifactsDirectory)
    } else if (config.ota.enabled) {
      otaDir = join(dirname(frameworkSource), 'ota')
    }
    let resolvedSourceMapOutput: string | undefined
    if (sourceMapOutput !== undefined) {
      resolvedSourceMapOutput = resolve(root, sourceMapOutput)
    }
    const releaseResult = await bundleStaticFramework(
      entryPath,
      destination,
      frameworkSource,
      androidAssetsPath,
      'android',
      reactCompiler,
      appPlugins,
      resolvedSourceMapOutput,
      { fullSurfaceFramework: fullSurfaceFramework, otaArtifactsDirectory: otaDir },
    )
    if (otaDir !== undefined) {
      await writeOTAArtifacts({
        root: root,
        platform: 'android',
        bundleOutput: destination,
        artifactsDirectory: otaDir,
        releaseResult: releaseResult,
      })
    }
  } else if (release) {
    await bundleRelease(entryPath, destination, assetCatalogPath, androidAssetsPath, platform, reactCompiler, appPlugins)
  } else {
    await bundle(entryPath, destination, { assetCatalog: assetCatalogPath, androidAssetsDirectory: androidAssetsPath, platform: platform, reactCompiler: reactCompiler, appPlugins: appPlugins })
  }
}
