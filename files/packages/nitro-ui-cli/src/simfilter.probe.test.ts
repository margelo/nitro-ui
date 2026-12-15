import { expect, mock, test as it } from 'bun:test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const fake = process.env.FAKE_DIR as string
mock.module('./appConfig', () => ({
  readAppConfig: async () => ({ ios: { project: 'ios' }, android: { project: 'android' }, harness: { servers: [] } }),
}))
mock.module('./buildIOS', () => ({
  buildIOSApp: async (options: { device: { udid: string } }) => { throw new Error(`BUILD_FOR ${options.device.udid}`) },
  findIOSDevice: async () => { throw new Error('findIOSDevice should not be called') },
  localHostName: async () => 'host',
}))
mock.module('nitro-ui-harness/host', () => ({ runHarness: async () => { throw new Error('runHarness should not be called') } }))
const { test: runTests } = await import('./test')

it('ios test run without --device ignores booted non-iOS simulators', async () => {
  writeFileSync(join(fake, 'simctl.json'), JSON.stringify({ devices: {
    'com.apple.CoreSimulator.SimRuntime.watchOS-11-1': [{ udid: 'SIM-WATCH', name: 'Apple Watch Series 10', state: 'Booted' }],
    'com.apple.CoreSimulator.SimRuntime.iOS-18-1': [{ udid: 'SIM-IOS', name: 'iPhone 16', state: 'Booted' }],
  } }))
  let message = ''
  try {
    await runTests({ root: fake, platform: 'ios', device: undefined, patterns: [], build: false, testNamePattern: undefined, testTimeout: undefined, launchTimeout: undefined })
  } catch (error) {
    message = (error as Error).message
  }
  console.log('SELECTED', message)
  expect(message).toBe('BUILD_FOR SIM-IOS')
})

it('ios test run with --device naming a watchOS simulator is rejected', async () => {
  writeFileSync(join(fake, 'simctl.json'), JSON.stringify({ devices: {
    'com.apple.CoreSimulator.SimRuntime.watchOS-11-1': [{ udid: 'SIM-WATCH', name: 'Apple Watch Series 10', state: 'Booted' }],
    'com.apple.CoreSimulator.SimRuntime.iOS-18-1': [{ udid: 'SIM-IOS', name: 'iPhone 16', state: 'Booted' }],
  } }))
  let message = ''
  try {
    await runTests({ root: fake, platform: 'ios', device: 'SIM-WATCH', patterns: [], build: false, testNamePattern: undefined, testTimeout: undefined, launchTimeout: undefined })
  } catch (error) {
    message = (error as Error).message
  }
  console.log('REQUESTED WATCH ->', message)
  expect(message).toContain('No available simulator has the UDID or name SIM-WATCH')
})
