import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { buildFullSurfaceFramework, bundleOTA } from 'nitro-ui-bundler/release'
import { z } from 'zod'
import { readAppConfig } from './appConfig'
import { computeFingerprint, diffFingerprints, fingerprintReportSchema } from './fingerprint'
import { platformSchema } from './upgrade'

const embeddedFrameworkHeaderSchema = z.object({
  frameworkId: z.string().min(1),
  frameworkSpecifiers: z.array(z.string().min(1)),
})

export async function runBundleOTACommand(options: {
  root: string
  envFile?: string
  platform: string | undefined
  entry: string | undefined
  baseDirectory: string | undefined
  outputDirectory: string | undefined
  releaseId: string | undefined
  previousBundles: ReadonlyArray<string>
  noSourceMap: boolean
  json: boolean
}): Promise<void> {
  const platform = platformSchema.parse(options.platform)
  if (options.baseDirectory === undefined) {
    throw new Error('Specify --base-dir pointing to the archived native build artifacts (embedded.hbc and embedded-manifest.json).')
  }
  if (options.outputDirectory === undefined) {
    throw new Error('Specify --output-dir for the generated OTA release artifacts.')
  }
  const config = await readAppConfig(options.root)
  const entryPath = resolve(options.root, options.entry ?? config.entry)
  const baseDirectory = resolve(options.root, options.baseDirectory)
  const embeddedManifestPath = join(baseDirectory, 'embedded-manifest.json')
  const embeddedFingerprintPath = join(baseDirectory, 'fingerprint.json')

  // Assert the current workspace's full-surface framework still matches the archived binary contract.
  if (existsSync(embeddedManifestPath)) {
    const manifestHeader = embeddedFrameworkHeaderSchema.parse(JSON.parse(await readFile(embeddedManifestPath, 'utf8')))
    const currentFramework = await buildFullSurfaceFramework(
      entryPath,
      {
        mode: 'production',
        platform: platform,
        reactCompiler: config.reactCompiler,
        appPlugins: { root: options.root, entries: config.bundler.plugins },
      },
      manifestHeader.frameworkSpecifiers,
    )
    if (currentFramework.frameworkId !== manifestHeader.frameworkId) {
      throw new Error(
        `Static framework mismatch: current workspace frameworkId (${currentFramework.frameworkId}) does not match archived binary (${manifestHeader.frameworkId}). Ship a new native binary instead of an OTA update.`,
      )
    }
  }

  // Enforce native fingerprint parity when fingerprint.json is present in --base-dir.
  let verifiedFingerprint: string | undefined
  if (existsSync(embeddedFingerprintPath)) {
    const baseReport = fingerprintReportSchema.parse(JSON.parse(await readFile(embeddedFingerprintPath, 'utf8')))
    if (baseReport.platform !== platform) {
      throw new Error(`Fingerprint platform mismatch: ${embeddedFingerprintPath} is for ${baseReport.platform}, not ${platform}.`)
    }
    const currentReport = await computeFingerprint({
      root: options.root,
      platform: platform,
      frameworkId: baseReport.frameworkId ?? undefined,
      embeddedManifestPath: embeddedManifestPath,
    })
    if (currentReport.fingerprint !== baseReport.fingerprint) {
      const diff = diffFingerprints(baseReport, currentReport)
      const changedKeys = [
        ...diff.changed.map((item) => `changed:${item.key}`),
        ...diff.added.map((item) => `added:${item.key}`),
        ...diff.removed.map((item) => `removed:${item.key}`),
      ]
      throw new Error(
        `Native fingerprint mismatch (${currentReport.fingerprint} != ${baseReport.fingerprint}). Changed inputs: ${changedKeys.join(', ')}. Ship a new native binary.`,
      )
    }
    verifiedFingerprint = baseReport.fingerprint
  }

  const result = await bundleOTA({
    envFile: options.envFile,
    entry: entryPath,
    platform: platform,
    baseDirectory: baseDirectory,
    outputDirectory: resolve(options.root, options.outputDirectory),
    fingerprint: verifiedFingerprint,
    releaseId: options.releaseId,
    previousBundles: options.previousBundles.map((file) => resolve(options.root, file)),
    reactCompiler: config.reactCompiler,
    appPlugins: { root: options.root, entries: config.bundler.plugins },
    sourceMap: !options.noSourceMap,
  })

  if (options.json) {
    console.log(JSON.stringify(result, undefined, 2))
    return
  }

  const { launchAsset } = result.manifest
  console.log(`Bundled OTA release ${result.manifest.releaseId} (${platform})`)
  console.log(
    `  launchAsset: ${launchAsset.rawSize} B raw -> ${launchAsset.compressedSize} B ${launchAsset.encoding} (${launchAsset.sha256.slice(0, 12)})`,
  )
  for (const patch of launchAsset.patches) {
    const savings = Math.round((1 - patch.size / launchAsset.compressedSize) * 100)
    console.log(
      `  patch (${patch.algorithm}) from ${patch.fromSha256.slice(0, 12)}: ${patch.size} B (${savings}% smaller than full ${launchAsset.encoding})`,
    )
  }
  console.log(`  assets: ${result.reusedAssetCount} embedded vectors, ${result.uploadedAssetCount} packaged font and bitmap objects`)
}
