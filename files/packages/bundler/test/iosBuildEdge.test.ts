import { afterAll, beforeEach, expect, mock, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

type Target = { target: string; buildSettings: { PRODUCT_TYPE: string; TARGET_BUILD_DIR: string; FULL_PRODUCT_NAME: string } }
const products = mkdtempSync(join(tmpdir(), 'nitro-ios-edge-'))
afterAll(() => rmSync(products, { recursive: true, force: true }))
const appType = 'com.apple.product-type.application'
function target(name: string, productType: string, productName: string): Target {
  return { target: name, buildSettings: { PRODUCT_TYPE: productType, TARGET_BUILD_DIR: products, FULL_PRODUCT_NAME: productName } }
}

let targets: Target[] = []
let commands: string[][] = []
let settingsFail = false
beforeEach(() => {
  targets = [target('MyAppTests', 'com.apple.product-type.bundle.unit-test', 'MyAppTests.xctest'), target('MyApp', appType, 'MyApp.app')]
  commands = []
  settingsFail = false
})

mock.module('../src/run', () => ({
  run: async (command: string[]) => {
    commands.push(command)
    const joined = command.join(' ')
    if (command.includes('-showBuildSettings')) {
      if (settingsFail) throw new Error('xcodebuild: error: project not found')
      return JSON.stringify(targets)
    }
    if (joined.startsWith('xcrun simctl list')) return JSON.stringify({ devices: { ios: [{ name: 'iPhone 17', udid: 'booted', state: 'Booted' }] } })
    if (joined.startsWith('xcrun simctl bootstatus')) return ''
    if (joined.startsWith('xcrun xcodebuild') && command[command.length - 1] === 'build') return ''
    throw new Error(`Unexpected command: ${joined}`)
  },
}))

const { buildIOS, lastIOSBuild } = await import('../src/ios/build')
const ios = (scheme: string, t: string | undefined) => ({ project: 'App.xcodeproj', scheme: scheme, target: t })
const signal = () => AbortSignal.timeout(5_000)
const summary = () => commands.map((c) => c.slice(0, 3).join(' ') + (c.includes('-showBuildSettings') ? ' [showBuildSettings]' : c[c.length - 1] === 'build' ? ' [build]' : ''))

test('buildIOS builds, then returns the app the scheme builds via build settings', async () => {
  mkdirSync(join(products, 'MyApp.app'), { recursive: true })
  const result = await buildIOS('/project', ios('Example Dev', undefined), signal())
  console.log('buildIOS result:', JSON.stringify(result), 'commands:', JSON.stringify(summary()))
  expect(result).toEqual({ udid: 'booted', app: join(products, 'MyApp.app') })
  const buildIndex = commands.findIndex((c) => c[c.length - 1] === 'build')
  const settingsIndex = commands.findIndex((c) => c.includes('-showBuildSettings'))
  expect(buildIndex).toBeGreaterThanOrEqual(0)
  expect(settingsIndex).toBeGreaterThan(buildIndex)
  const build = commands[buildIndex]!
  const settings = commands[settingsIndex]!
  expect(build).toContain('id=booted')
  expect(settings).toContain('generic/platform=iOS Simulator')
  expect(settings).not.toContain('build')
  for (const command of [build, settings]) {
    expect(command[command.indexOf('-derivedDataPath') + 1]).toBe(join('/project', '.nitro', 'ios'))
    expect(command[command.indexOf('-scheme') + 1]).toBe('Example Dev')
    expect(command[command.indexOf('-configuration') + 1]).toBe('Debug')
  }
})

test('buildIOS with two app targets and no ios.target asks for ios.target', async () => {
  targets.push(target('Clip', appType, 'Clip.app'))
  await expect(buildIOS('/project', ios('Example', undefined), signal())).rejects.toThrow('Set ios.target')
  console.log('ambiguous buildIOS commands:', JSON.stringify(summary()))
})

test('ios.target naming a non-application target is rejected', async () => {
  mkdirSync(join(products, 'MyAppTests.xctest'), { recursive: true })
  await expect(lastIOSBuild('/project', ios('Example', 'MyAppTests'), signal())).rejects.toThrow('Set ios.target in app.json to select the application target to launch.')
})

test('selected app target not built yet is reported even when another app is built, without simctl', async () => {
  mkdirSync(join(products, 'MyApp.app'), { recursive: true })
  targets.push(target('Unbuilt', appType, 'Unbuilt.app'))
  await expect(lastIOSBuild('/project', ios('Example', 'Unbuilt'), signal())).rejects.toThrow('No iOS build yet. Press i to build and open the app first.')
  expect(commands.some((c) => c.includes('simctl'))).toBe(false)
})

test('a failing showBuildSettings surfaces its error and boots no simulator', async () => {
  settingsFail = true
  await expect(lastIOSBuild('/project', ios('Example', undefined), signal())).rejects.toThrow('project not found')
  expect(commands.some((c) => c.includes('simctl'))).toBe(false)
})
