import { beforeAll, afterAll, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { computeFingerprint, type FingerprintReport } from '../src/fingerprint'

const exampleRoot = resolve(import.meta.dir, '../../../apps/example')
const cli = join(import.meta.dir, '../src/cli.ts')
let archive = ''
let androidPath = ''
let iosPath = ''
let android: FingerprintReport
let ios: FingerprintReport

beforeAll(async () => {
  archive = await mkdtemp(join(tmpdir(), 'nitro-probe-'))
  android = await computeFingerprint({ root: exampleRoot, platform: 'android' })
  ios = await computeFingerprint({ root: exampleRoot, platform: 'ios' })
  androidPath = join(archive, 'android', 'fingerprint.json')
  iosPath = join(archive, 'ios', 'fingerprint.json')
  await Bun.write(androidPath, JSON.stringify(android))
  await Bun.write(iosPath, JSON.stringify(ios))
}, 120_000)

afterAll(async () => { await rm(archive, { recursive: true, force: true }) })

async function run(args: string[]) {
  const command = Bun.spawn([process.execPath, cli, 'fingerprint', '--root', exampleRoot, ...args], { stdout: 'pipe', stderr: 'pipe' })
  const [stdout, stderr, status] = await Promise.all([new Response(command.stdout).text(), new Response(command.stderr).text(), command.exited])
  console.log(`[probe] args=${JSON.stringify(args.map((a) => a.startsWith(archive) ? a.slice(archive.length) : a))} status=${status} stdout=${JSON.stringify(stdout.slice(0, 300))} stderr=${JSON.stringify(stderr.slice(0, 300))}`)
  return { stdout, stderr, status }
}

test('android report, no --platform: inferred android, no differences', async () => {
  const r = await run(['--compare', androidPath])
  expect(r.status).toBe(0)
  expect(r.stdout).toContain(`android fingerprint: ${android.fingerprint}`)
  expect(r.stdout).toContain('No fingerprint differences.')
}, 120_000)

test('android report, --platform ios: rejected with platform message', async () => {
  const r = await run(['--compare', androidPath, '--platform', 'ios'])
  expect(r.status).not.toBe(0)
  expect(r.stderr).toContain('is the android fingerprint. Compare it with --platform android.')
}, 120_000)

test('ios report, --platform android: rejected with platform message', async () => {
  const r = await run(['--compare', iosPath, '--platform', 'android'])
  expect(r.status).not.toBe(0)
  expect(r.stderr).toContain('is the ios fingerprint. Compare it with --platform ios.')
}, 120_000)

test('ios report, no --platform: ios, no differences', async () => {
  const r = await run(['--compare', iosPath])
  expect(r.status).toBe(0)
  expect(r.stdout).toContain(`ios fingerprint: ${ios.fingerprint}`)
  expect(r.stdout).toContain('No fingerprint differences.')
}, 120_000)

test('android report, --platform android: still works', async () => {
  const r = await run(['--compare', androidPath, '--platform', 'android'])
  expect(r.status).toBe(0)
  expect(r.stdout).toContain('No fingerprint differences.')
}, 120_000)

test('android report, --json, no --platform: json report is android with empty diff', async () => {
  const r = await run(['--compare', androidPath, '--json'])
  expect(r.status).toBe(0)
  const parsed = JSON.parse(r.stdout)
  expect(parsed.report.platform).toBe('android')
  expect(parsed.report.fingerprint).toBe(android.fingerprint)
  expect(parsed.diff).toEqual({ changed: [], added: [], removed: [] })
}, 120_000)

test('invalid --platform with --compare: unsupported platform error first', async () => {
  const r = await run(['--compare', androidPath, '--platform', 'windows'])
  expect(r.status).not.toBe(0)
  expect(r.stderr).toContain('Unsupported platform')
}, 120_000)

test('no --compare, no --platform: still defaults to ios', async () => {
  const r = await run([])
  expect(r.status).toBe(0)
  expect(r.stdout).toContain(`ios fingerprint: ${ios.fingerprint}`)
}, 120_000)
