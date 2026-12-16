import { afterAll, beforeEach, expect, mock, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const products = mkdtempSync(join(tmpdir(), 'nitro-ios-extra-'))
afterAll(() => rmSync(products, { recursive: true, force: true }))
const appType = 'com.apple.product-type.application'
function t(name: string, type: string, product: string) {
  return { target: name, buildSettings: { PRODUCT_TYPE: type, TARGET_BUILD_DIR: products, FULL_PRODUCT_NAME: product } }
}
let targets: unknown[] = []
let commands: string[][] = []
beforeEach(() => {
  targets = [t('MyAppTests', 'com.apple.product-type.bundle.unit-test', 'MyAppTests.xctest'), t('NitroUI Example', appType, 'NitroUI Example.app')]
  commands = []
})
mock.module('../src/run', () => ({
  run: async (command: string[]) => {
    commands.push(command)
    const s = command.join(' ')
    if (command.includes('-showBuildSettings')) return JSON.stringify(targets)
    if (s.startsWith('xcrun simctl list')) return JSON.stringify({ devices: { ios: [{ name: 'iPhone 17', udid: 'UDID-1', state: 'Shutdown' }] } })
    if (s.startsWith('xcrun simctl boot')) return ''
    if (s.startsWith('xcrun simctl bootstatus')) return ''
    if (command.includes('build') && s.startsWith('xcrun xcodebuild')) return ''
    throw new Error(`Unexpected command: ${s}`)
  },
}))
const { buildIOS, lastIOSBuild } = await import('../src/ios/build')
const ios = (target: string | undefined) => ({ project: 'App.xcodeproj', scheme: 'Example Dev', target })

function dest(command: string[]) { return command[command.indexOf('-destination') + 1] }

test('buildIOS builds for the booted udid then returns the app target product, not <scheme>.app', async () => {
  const result = await buildIOS('/project', ios(undefined), AbortSignal.timeout(5000))
  console.log('COMMANDS ' + JSON.stringify(commands.map((c) => c.join(' '))))
  expect(result).toEqual({ udid: 'UDID-1', app: join(products, 'NitroUI Example.app') })
  const build = commands.findIndex((c) => c.at(-1) === 'build')
  const settings = commands.findIndex((c) => c.includes('-showBuildSettings'))
  expect(build).toBeGreaterThan(-1)
  expect(settings).toBeGreaterThan(build)
  expect(dest(commands[build]!)).toBe('id=UDID-1')
  expect(dest(commands[settings]!)).toBe('generic/platform=iOS Simulator')
  expect(commands[settings]).toContain('-json')
  expect(commands[settings]).toContain('-quiet')
  expect(commands[settings]![commands[settings]!.indexOf('-scheme') + 1]).toBe('Example Dev')
  expect(commands[settings]![commands[settings]!.indexOf('-derivedDataPath') + 1]).toBe(join('/project', '.nitro', 'ios'))
})

test('buildIOS with an ios.target that does not exist reports the target error', async () => {
  await expect(buildIOS('/project', ios('Nope'), AbortSignal.timeout(5000))).rejects.toThrow('Set ios.target in app.json')
})

test('buildIOS with ios.target naming a non-application target reports the target error', async () => {
  await expect(buildIOS('/project', ios('MyAppTests'), AbortSignal.timeout(5000))).rejects.toThrow('Set ios.target in app.json')
})

test('a scheme with no application target reports the target error', async () => {
  targets = [t('MyAppTests', 'com.apple.product-type.bundle.unit-test', 'MyAppTests.xctest')]
  await expect(lastIOSBuild('/project', ios(undefined), AbortSignal.timeout(5000))).rejects.toThrow('Set ios.target in app.json')
  expect(commands.some((c) => c.includes('simctl'))).toBe(false)
})

test('lastIOSBuild with an existing build boots the simulator and returns it', async () => {
  mkdirSync(join(products, 'NitroUI Example.app'), { recursive: true })
  const result = await lastIOSBuild('/project', ios('NitroUI Example'), AbortSignal.timeout(5000))
  expect(result).toEqual({ udid: 'UDID-1', app: join(products, 'NitroUI Example.app') })
  const settings = commands.findIndex((c) => c.includes('-showBuildSettings'))
  const boot = commands.findIndex((c) => c.join(' ').startsWith('xcrun simctl boot '))
  expect(settings).toBeGreaterThan(-1)
  expect(boot).toBeGreaterThan(settings)
})
