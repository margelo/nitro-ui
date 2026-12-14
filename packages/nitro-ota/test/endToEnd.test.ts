import { expect, mock, test } from 'bun:test'
import { createPublicKey, generateKeyPairSync, sign, verify } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { spawn } from 'bun'
import {
  applyBsdiffZstdPatch,
  buildEmbeddedManifest,
  bundleOTA,
  compilerFlags,
  type OTAReleaseManifest,
  readHermesBytecodeVersion,
  sha256Hex,
} from 'nitro-ui-bundler/release'
import type { NativeAsset } from '../../bundler/src/NativeAsset'
import { splitStaticFramework } from '../../bundler/src/staticFramework'
import type { NativeOTAReleaseInput, NativeOTAState } from '../src/specs/OTANative.nitro'
import type { OTANativeBridge, OTATelemetryEvent } from '../src/types'

// Running in host Bun without native NitroModulesProxy installed; the device is simulated below.
mock.module('../src/specs/OTANative.nitro', () => ({ OTANative: {} }))

const { CallstackOTADriver } = await import('../src/callstackDriver')
const { OTAClient } = await import('../src/otaClient')

const fixtureDir = resolve(import.meta.dir, '../../bundler/test/fixtures/staticFramework')
const PNG_ONE = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
)
const PNG_TWO = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8cfc000000301010018dd8db00000000049454e44ae426082',
  'hex',
)

function spkiFromRawEd25519Base64(rawBase64: string) {
  const raw = Buffer.from(rawBase64, 'base64')
  const prefix = Buffer.from('302a300506032b6570032100', 'hex')
  return createPublicKey({ key: Buffer.concat([prefix, raw]), format: 'der', type: 'spki' })
}

function appSource(label: string, extra = ''): string {
  const fillers = Array.from(
    { length: 50 },
    (_, i) => `export function fn_${i}(n: number) { return greet('f_${i}_' + (n + ${i})) }`,
  ).join('\n')
  return `import { greet } from 'nitro-ui-core/fixture'\nimport logo from './logo.png'\nexport const label = ${JSON.stringify(label)}\nexport const logoAsset = logo\n${fillers}\n${extra}\n`
}

function makeSimulatedDevice(embeddedBytes: Uint8Array, fingerprint: string, frameworkId: string) {
  const objects = new Map<string, Uint8Array>()
  const releases = new Map<string, NativeOTAReleaseInput>()
  const catalogVersions = new Map<string, number>()
  const embeddedSha = sha256Hex(embeddedBytes)
  const state: NativeOTAState = {
    embeddedBuildId: 'build-1',
    embeddedBaseSha256: embeddedSha,
    embeddedBuiltAt: '2026-01-01T00:00:00.000Z',
    embeddedChannel: '',
    fingerprint: fingerprint,
    frameworkId: frameworkId,
    hbcVersion: 100,
    installId: 'device-e2e-001',
    lastSeenCatalogVersion: 0,
    runningReleaseId: '',
    activeReleaseId: '',
    stagedReleaseId: '',
    previousHealthyReleaseId: '',
    launchState: 'embedded',
    launchAttempts: 0,
    failedReleaseIds: [],
  }

  const bridge: OTANativeBridge = {
    getState: () => ({ ...state, failedReleaseIds: [...state.failedReleaseIds] }),
    hasObject: (sha) => objects.has(sha),
    stageRawBytes: async (data, expectedSha) => {
      const bytes = new Uint8Array(data)
      if (sha256Hex(bytes) !== expectedSha) throw new Error('Raw SHA-256 mismatch')
      objects.set(expectedSha, bytes)
    },
    stageCompressedLaunchAsset: async (gzipData, expectedSha) => {
      const raw = new Uint8Array(gunzipSync(Buffer.from(gzipData)))
      if (sha256Hex(raw) !== expectedSha) throw new Error('Gzip SHA-256 mismatch')
      objects.set(expectedSha, raw)
    },
    applyPatchAndStageLaunchAsset: async (baseSha, patchData, expectedTargetSha) => {
      const base = objects.get(baseSha) ?? (baseSha === embeddedSha ? embeddedBytes : undefined)
      if (base === undefined) throw new Error(`Base ${baseSha} unavailable`)
      const out = applyBsdiffZstdPatch(base, new Uint8Array(patchData))
      if (sha256Hex(out) !== expectedTargetSha) throw new Error('Patched SHA-256 mismatch')
      objects.set(expectedTargetSha, out)
    },
    commitStagedRelease: (release) => {
      releases.set(release.releaseId, release)
      state.stagedReleaseId = release.releaseId
      state.launchState = 'staged'
    },
    confirmLaunchReady: () => {
      if (state.runningReleaseId.length === 0) return false
      state.activeReleaseId = state.runningReleaseId
      state.launchState = 'healthy'
      return true
    },
    reportLaunchError: () => {},
    rollbackToEmbedded: () => {
      state.activeReleaseId = ''
      state.stagedReleaseId = ''
      state.previousHealthyReleaseId = ''
      state.runningReleaseId = ''
      state.launchState = 'embedded'
    },
    rollbackToRelease: (releaseId) => {
      if (!releases.has(releaseId)) return false
      state.stagedReleaseId = releaseId
      state.launchState = 'staged'
      return true
    },
    applyRevocations: (revokedIds) => {
      let runningRevoked = false
      for (const id of revokedIds) {
        if (!state.failedReleaseIds.includes(id)) state.failedReleaseIds.push(id)
        if (state.stagedReleaseId === id) state.stagedReleaseId = ''
        if (state.activeReleaseId === id) state.activeReleaseId = ''
        if (state.previousHealthyReleaseId === id) state.previousHealthyReleaseId = ''
        if (state.runningReleaseId === id) runningRevoked = true
      }
      return runningRevoked
    },
    getLastSeenCatalogVersion: (scopeKey) => catalogVersions.get(scopeKey) ?? 0,
    updateLastSeenCatalogVersion: (scopeKey, v) => {
      const current = catalogVersions.get(scopeKey) ?? 0
      if (v > current) catalogVersions.set(scopeKey, v)
      if (v > state.lastSeenCatalogVersion) state.lastSeenCatalogVersion = v
    },
    collectGarbage: () => 0,
    verifyEd25519: (pub, msg, sig) =>
      verify(null, Buffer.from(msg, 'utf8'), spkiFromRawEd25519Base64(pub), Buffer.from(sig, 'base64')),
    sha256Hex: (msg) => sha256Hex(msg),
  }

  function simulateRebootIntoStaged() {
    if (state.stagedReleaseId.length > 0) {
      state.runningReleaseId = state.stagedReleaseId
      state.stagedReleaseId = ''
      state.launchState = 'launching'
      bridge.confirmLaunchReady()
    }
  }

  return { bridge: bridge, objects: objects, state: state, simulateRebootIntoStaged: simulateRebootIntoStaged }
}


/**
 * The CDN an OTA backend publishes to, in memory: each release's objects from
 * its bundle folder, and one signed catalog for the channel, the way the
 * Callstack platform writes them.
 */
function createTestCDN(scope: { projectId: string; channel: string; fingerprint: string }) {
  const baseUrl = 'https://cdn.test'
  const files = new Map<string, Uint8Array>()
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const spki = Buffer.from(publicKey.export({ format: 'der', type: 'spki' }))
  const publicKeys = { k1: spki.subarray(spki.length - 32).toString('base64') }
  const releases: unknown[] = []
  const revokedReleaseIds: string[] = []
  let manifest: OTAReleaseManifest | undefined
  let catalogVersion = 0
  const catalogPath = `${scope.projectId}/ios/${scope.channel}/${scope.fingerprint}/catalog.json`
  const url = (objectPath: string) => `${baseUrl}/${objectPath}`

  async function upload(bundleDir: string, objectPath: string) {
    files.set(objectPath, await readFile(join(bundleDir, objectPath)))
  }

  function signCatalog() {
    if (manifest === undefined) return
    catalogVersion += 1
    const payload = JSON.stringify({
      ...scope,
      platform: manifest.platform,
      frameworkId: manifest.frameworkId,
      hbcVersion: manifest.hbcVersion,
      catalogVersion,
      expiresAt: new Date(Date.now() + 7 * 24 * 3600_000).toISOString(),
      revokedReleaseIds,
      releases,
    })
    const signature = sign(null, Buffer.from(payload), privateKey).toString('base64')
    files.set(catalogPath, Buffer.from(JSON.stringify({ schemaVersion: 1, keyId: 'k1', signature, payload })))
  }

  return {
    publicKeys,
    /** Uploads a bundle folder's objects and adds its release to the top of the catalog. */
    async publish(bundleDir: string, release: OTAReleaseManifest, createdAt: string) {
      manifest = release
      const { launchAsset } = release
      await upload(bundleDir, launchAsset.objectPath)
      for (const patch of launchAsset.patches) await upload(bundleDir, patch.objectPath)
      const assets = []
      for (const asset of release.assets) {
        const variants =
          asset.kind === 'font'
            ? [{ scale: 0, ...asset }]
            : (['1', '2', '3'] as const).flatMap((scale) =>
                asset.variants[scale] ? [{ scale: Number(scale), ...asset.variants[scale] }] : [],
              )
        for (const variant of variants) {
          if (!variant.embedded) await upload(bundleDir, variant.objectPath)
          assets.push({
            name: asset.name,
            kind: asset.kind,
            scale: variant.scale,
            sha256: variant.sha256,
            size: variant.size,
            url: url(variant.objectPath),
            embedded: variant.embedded,
          })
        }
      }
      releases.unshift({
        releaseId: release.releaseId,
        createdAt,
        rolloutPercent: 100,
        forceUpdate: false,
        launchAsset: {
          sha256: launchAsset.sha256,
          rawSize: launchAsset.rawSize,
          compressedSize: launchAsset.compressedSize,
          encoding: launchAsset.encoding,
          url: url(launchAsset.objectPath),
          patches: launchAsset.patches.map((patch) => ({
            algorithm: patch.algorithm,
            fromSha256: patch.fromSha256,
            toSha256: patch.toSha256,
            url: url(patch.objectPath),
            size: patch.size,
          })),
        },
        assets,
        metadata: {},
      })
      signCatalog()
    },
    revoke(releaseId: string) {
      revokedReleaseIds.push(releaseId)
      signCatalog()
    },
    /** What devices fetch: every request is answered from the uploaded files. */
    fetch: (async (input: string | URL | Request) => {
      const requested = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      const bytes = files.get(requested.slice(baseUrl.length + 1))
      return bytes === undefined ? new Response(null, { status: 404 }) : new Response(bytes)
    }) as typeof fetch,
    baseUrl,
  }
}

test('a device updates through bundled releases: patch from the embedded build, sibling patch, then back after a revoke', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'nitro-ota-e2e-'))
  try {
    const nmDir = join(workDir, 'node_modules')
    await mkdir(nmDir, { recursive: true })
    await symlink(fixtureDir, join(nmDir, 'nitro-ui-core'))
    await symlink(resolve(import.meta.dir, '../../nitro-ui-renderer'), join(nmDir, 'nitro-ui-renderer'))
    const appDir = join(workDir, 'app')
    const baseDir = join(workDir, 'base')
    const r1Dir = join(workDir, 'r1')
    const r2Dir = join(workDir, 'r2')
    await mkdir(appDir, { recursive: true })
    await mkdir(baseDir, { recursive: true })
    await writeFile(join(appDir, 'logo.png'), PNG_ONE)
    await writeFile(join(appDir, 'badge.png'), PNG_TWO)

    // 1. Build embedded R0 binary artifacts
    const entryPath = join(appDir, 'index.ts')
    await writeFile(entryPath, appSource('v0'))
    let embeddedAssets: ReadonlyArray<NativeAsset> = []
    const r0Split = await splitStaticFramework(
      entryPath,
      {
        mode: 'production',
        platform: 'ios',
        onAssets: (assets) => {
          embeddedAssets = assets
        },
      },
      false,
      true,
      ['nitro-ui-core/fixture', 'nitro-ui-renderer/hybrids'],
    )
    const r0Js = join(baseDir, 'main.js')
    const r0Hbc = join(baseDir, 'embedded.hbc')
    await writeFile(r0Js, r0Split.app)
    const { hermescPath } = await import('nitro-hermes')
    expect(await spawn([hermescPath, ...compilerFlags, '-emit-binary', '-out', r0Hbc, r0Js]).exited).toBe(0)
    const r0Bytes = await readFile(r0Hbc)
    const hbcVersion = await readHermesBytecodeVersion(dirname(Bun.resolveSync('nitro-hermes/package.json', import.meta.dir)))
    const embeddedManifest = buildEmbeddedManifest({
      platform: 'ios',
      frameworkId: r0Split.frameworkId,
      frameworkSpecifiers: r0Split.frameworkSpecifiers,
      hbcVersion: hbcVersion,
      bytecode: r0Bytes,
      assets: embeddedAssets,
    })
    await writeFile(join(baseDir, 'embedded-manifest.json'), `${JSON.stringify(embeddedManifest, undefined, 2)}\n`)

    // 2. Bundle OTA R1 & R2 (canonical base R0 + sibling patch R1->R2)
    await writeFile(entryPath, appSource('v1'))
    const r1 = await bundleOTA({
      entry: entryPath,
      platform: 'ios',
      baseDirectory: baseDir,
      outputDirectory: r1Dir,
      releaseId: 'rel_100',
    })

    await writeFile(entryPath, appSource('v2', `import badge from './badge.png'\nexport const badgeAsset = badge\n`))
    const r2 = await bundleOTA({
      entry: entryPath,
      platform: 'ios',
      baseDirectory: baseDir,
      outputDirectory: r2Dir,
      releaseId: 'rel_200',
      previousBundles: [r1.bytecodePath],
    })

    // 3. Publish R1 to staging, the channel this build embedded.
    const fingerprint = 'fp-ios-e2e'
    const cdn = createTestCDN({ projectId: 'com.callstack.demo', channel: 'staging', fingerprint })
    await cdn.publish(r1Dir, r1.manifest, '2026-02-01T00:00:00.000Z')

    // 4. The device stages R1 with a compact bsdiff patch from its embedded bytecode.
    const device = makeSimulatedDevice(r0Bytes, fingerprint, r0Split.frameworkId)
    device.state.embeddedChannel = 'staging'
    const events: OTATelemetryEvent[] = []
    const client = new OTAClient()
    client.configure({
      driver: new CallstackOTADriver({
        projectId: 'com.callstack.demo',
        catalogBaseUrl: cdn.baseUrl,
        publicKeys: cdn.publicKeys,
        fetchImpl: cdn.fetch,
        nativeBridge: device.bridge,
      }),
      platform: 'ios',
      fetchImpl: cdn.fetch,
      nativeBridge: device.bridge,
      onEvent: (event) => events.push(event),
    })

    const planR1 = await client.checkForUpdate()
    expect(planR1.kind).toBe('update')
    const installR1 = await client.downloadAndStage(planR1)
    expect(installR1.applied).toBe(true)
    expect(installR1.usedPatch).toBe(true)
    expect(installR1.downloadedBytes).toBeLessThan(r1.manifest.launchAsset.compressedSize)
    expect(Buffer.from(device.objects.get(r1.manifest.launchAsset.sha256) ?? []).equals(await readFile(r1.bytecodePath))).toBe(true)

    device.simulateRebootIntoStaged()
    expect(device.state.activeReleaseId).toBe('rel_100')

    // 5. R2 reaches the device as a sibling patch from R1, with its new badge.png.
    await cdn.publish(r2Dir, r2.manifest, '2026-03-01T00:00:00.000Z')
    const planR2 = await client.checkForUpdate()
    expect(planR2.kind).toBe('update')
    const installR2 = await client.downloadAndStage(planR2)
    expect(installR2.applied).toBe(true)
    expect(installR2.usedPatch).toBe(true)
    expect(Buffer.from(device.objects.get(r2.manifest.launchAsset.sha256) ?? []).equals(await readFile(r2.bytecodePath))).toBe(true)

    device.simulateRebootIntoStaged()
    expect(device.state.activeReleaseId).toBe('rel_200')

    // 6. Revoking R2 sends the device back to R1 right away.
    cdn.revoke('rel_200')
    const revertPlan = await client.checkForUpdate()
    expect(revertPlan.kind).toBe('update')
    if (revertPlan.kind === 'update') {
      expect(revertPlan.releaseId).toBe('rel_100')
      expect(revertPlan.forceUpdate).toBe(true)
    }

    // 7. The client reported each install, which is what a backend counts adoption from.
    const staged = events.filter((event) => event.type === 'staged').map((event) => event.releaseId)
    expect(staged).toEqual(['rel_100', 'rel_200'])
    expect(events.filter((event) => event.type === 'patch_applied')).toHaveLength(2)
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }
})
