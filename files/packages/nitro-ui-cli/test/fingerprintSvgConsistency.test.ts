import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { bundle } from 'nitro-ui-bundler'
import { sha256Hex } from 'nitro-ui-bundler/release'
import { readAppConfig } from '../src/appConfig'
import { computeFingerprint } from '../src/fingerprint'

const root = resolve(import.meta.dir, '../../../apps/example')

// Mirrors writeOTAArtifacts: the embedded SVG set comes from SVGs kept in the release bundle.
async function retainedSvgs(): Promise<Array<{ name: string; sha256: string }>> {
  const config = await readAppConfig(root)
  const out = await mkdtemp(join(tmpdir(), 'fp-svg-'))
  let svgs: Array<{ name: string; sha256: string }> = []
  try {
    await bundle(resolve(root, config.entry), join(out, 'main.js'), {
      mode: 'production',
      platform: 'ios',
      reactCompiler: config.reactCompiler,
      appPlugins: { root: root, entries: config.bundler.plugins },
      onAssets: (assets) => {
        svgs = []
        for (const a of assets) if (a.kind === 'vector') svgs.push({ name: a.name, sha256: sha256Hex(a.data) })
      },
    })
  } finally {
    await rm(out, { recursive: true, force: true })
  }
  return svgs
}

async function compare(label: string) {
  const retained = await retainedSvgs()
  const embedded = await computeFingerprint({ root, platform: 'ios', frameworkId: 'fw', embeddedSvgHashes: retained })
  const cli = await computeFingerprint({ root, platform: 'ios', frameworkId: 'fw' })
  const e = embedded.sources.find((s) => s.key === 'svg:embedded')?.hash ?? 'none'
  const c = cli.sources.find((s) => s.key === 'svg:embedded')?.hash ?? 'none'
  console.log(`[${label}] retainedSvgCount=${retained.length} embedded.fingerprint=${embedded.fingerprint.slice(0, 12)} cli.fingerprint=${cli.fingerprint.slice(0, 12)} svgSource embedded=${e.slice(0, 12)} cli=${c.slice(0, 12)}`)
  return { embedded, cli }
}

test('baseline: CLI fingerprint equals release-embedded fingerprint for the example app', async () => {
  const { embedded, cli } = await compare('baseline')
  expect(cli.fingerprint).toBe(embedded.fingerprint)
}, 300000)

test('unused SVG on disk: CLI fingerprint still equals release-embedded fingerprint', async () => {
  const dir = join(root, 'src/assets')
  await mkdir(dir, { recursive: true })
  const probe = join(dir, '__fingerprint_unused_probe.svg')
  await writeFile(probe, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1"/></svg>\n')
  try {
    const { embedded, cli } = await compare('unused-svg')
    expect(cli.fingerprint).toBe(embedded.fingerprint)
  } finally {
    await rm(probe, { force: true })
  }
}, 300000)
