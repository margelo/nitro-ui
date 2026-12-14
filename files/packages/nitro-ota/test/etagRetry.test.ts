import { expect, mock, test } from 'bun:test'
import { createHash, createPublicKey, generateKeyPairSync, sign, verify } from 'node:crypto'
import type { NativeOTAState } from '../src/specs/OTANative.nitro'
import type { OTANativeBridge } from '../src/types'

mock.module('../src/specs/OTANative.nitro', () => ({ OTANative: {} }))
const { CallstackOTADriver } = await import('../src/callstackDriver')
const { OTAClient } = await import('../src/otaClient')

const sha = (d: string | Uint8Array) => createHash('sha256').update(d).digest('hex')
function spki(rawBase64: string) {
  const prefix = Buffer.from('302a300506032b6570032100', 'hex')
  return createPublicKey({ key: Buffer.concat([prefix, Buffer.from(rawBase64, 'base64')]), format: 'der', type: 'spki' })
}

function makeBridge() {
  const objects = new Map<string, Uint8Array>()
  const versions = new Map<string, number>()
  const state: NativeOTAState = {
    embeddedBuildId: 'build-1',
    embeddedBaseSha256: sha('embedded'),
    embeddedBuiltAt: '2026-01-01T00:00:00.000Z',
    fingerprint: 'fp-1',
    frameworkId: 'fw-1',
    hbcVersion: 100,
    installId: 'install-1',
    lastSeenCatalogVersion: 0,
    runningReleaseId: '',
    activeReleaseId: '',
    stagedReleaseId: '',
    previousHealthyReleaseId: '',
    launchState: 'embedded',
    launchAttempts: 0,
    failedReleaseIds: [],
  } as NativeOTAState
  const bridge: OTANativeBridge = {
    getState: () => ({ ...state, failedReleaseIds: [...state.failedReleaseIds] }),
    hasObject: (s) => objects.has(s),
    stageRawBytes: async (data, exp) => {
      const b = new Uint8Array(data)
      if (sha(b) !== exp) throw new Error('sha mismatch')
      objects.set(exp, b)
    },
    stageCompressedLaunchAsset: async () => {
      throw new Error('unused')
    },
    applyPatchAndStageLaunchAsset: async () => {
      throw new Error('unused')
    },
    commitStagedRelease: (r) => {
      state.stagedReleaseId = r.releaseId
      state.launchState = 'staged'
    },
    confirmLaunchReady: () => false,
    reportLaunchError: () => {},
    rollbackToEmbedded: () => {},
    rollbackToRelease: () => false,
    applyRevocations: () => false,
    getLastSeenCatalogVersion: (k) => versions.get(k) ?? 0,
    updateLastSeenCatalogVersion: (k, v) => {
      if (v > (versions.get(k) ?? 0)) versions.set(k, v)
    },
    collectGarbage: () => 0,
    verifyEd25519: (pub, msg, sig) => verify(null, Buffer.from(msg, 'utf8'), spki(pub), Buffer.from(sig, 'base64')),
    sha256Hex: (m) => sha(m),
  }
  return { bridge, state }
}

async function runScenario(sendEtag: boolean) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const der = Buffer.from(publicKey.export({ format: 'der', type: 'spki' }))
  const publicKeys = { k1: der.subarray(der.length - 32).toString('base64') }
  const bundle = Buffer.from('NEW_BUNDLE_BYTES_'.repeat(20))
  const bundleSha = sha(bundle)
  const bundleUrl = `https://cdn.test/objects/${bundleSha}`
  const payload = JSON.stringify({
    appId: 'com.example.app',
    platform: 'ios',
    channel: 'production',
    fingerprint: 'fp-1',
    frameworkId: 'fw-1',
    hbcVersion: 100,
    catalogVersion: 1,
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    revokedReleaseIds: [],
    releases: [
      {
        releaseId: 'rel_1',
        createdAt: '2026-06-01T00:00:00.000Z',
        rolloutPercent: 100,
        forceUpdate: false,
        launchAsset: {
          sha256: bundleSha,
          rawSize: bundle.byteLength,
          compressedSize: bundle.byteLength,
          encoding: 'raw',
          url: bundleUrl,
          patches: [],
        },
        assets: [],
        metadata: {},
      },
    ],
  })
  const envelope = {
    schemaVersion: 1,
    keyId: 'k1',
    signature: sign(null, Buffer.from(payload, 'utf8'), privateKey).toString('base64'),
    payload,
  }
  const ETAG = '"v1"'
  let catalogRequests = 0
  let bundleRequests = 0
  const inmSeen: string[] = []
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (url.endsWith('/catalog.json')) {
      catalogRequests += 1
      const h = (init?.headers ?? {}) as Record<string, string>
      const inm = h['If-None-Match']
      if (inm !== undefined) inmSeen.push(inm)
      if (sendEtag && inm === ETAG) return new Response(null, { status: 304, headers: { etag: ETAG } })
      const headers: Record<string, string> = { 'content-type': 'application/json' }
      if (sendEtag) headers.etag = ETAG
      return new Response(JSON.stringify(envelope), { status: 200, headers })
    }
    if (url === bundleUrl) {
      bundleRequests += 1
      if (bundleRequests === 1) return new Response('transient CDN failure', { status: 503 })
      return new Response(bundle)
    }
    return new Response(null, { status: 404 })
  }) as typeof fetch

  const env = makeBridge()
  const client = new OTAClient()
  client.configure({
    driver: new CallstackOTADriver({ appId: 'com.example.app', catalogBaseUrl: 'https://cdn.test', publicKeys, fetchImpl, nativeBridge: env.bridge }),
    platform: 'ios',
    channel: 'production',
    fetchImpl,
    nativeBridge: env.bridge,
  })

  const plan1 = await client.checkForUpdate()
  let installError = ''
  try {
    await client.downloadAndStage(plan1)
  } catch (e) {
    installError = e instanceof Error ? e.message : String(e)
  }
  const plan2 = await client.checkForUpdate()
  if (plan2.kind === 'update') {
    await client.downloadAndStage(plan2)
  }
  const result = {
    sendEtag,
    plan1Kind: plan1.kind,
    installError,
    plan2Kind: plan2.kind,
    stagedReleaseId: env.state.stagedReleaseId,
    catalogRequests,
    bundleRequests,
    ifNoneMatchSent: inmSeen,
  }
  console.log('SCENARIO ' + JSON.stringify(result))
  return result
}

test('control: without ETag, a retry after a transient download failure re-offers and stages the update', async () => {
  const r = await runScenario(false)
  expect(r.plan1Kind).toBe('update')
  expect(r.installError).toContain('HTTP 503')
  expect(r.plan2Kind).toBe('update')
  expect(r.stagedReleaseId).toBe('rel_1')
})

test('with ETag: a retry after a transient download failure should still re-offer the update (not 304 -> noop)', async () => {
  const r = await runScenario(true)
  expect(r.plan1Kind).toBe('update')
  expect(r.installError).toContain('HTTP 503')
  expect(r.plan2Kind).toBe('update')
  expect(r.stagedReleaseId).toBe('rel_1')
})
