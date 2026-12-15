import { beforeEach, expect, mock, test } from 'bun:test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const fake = process.env.FAKE_DIR as string
const write = (name: string, contents: string) => writeFileSync(join(fake, name), contents)
type Choice = { title: string; value: string }
let asked: { choices: Choice[] }[] = []
let pick: (choices: Choice[]) => string | undefined = (choices) => choices[0]?.value
mock.module('prompts', () => ({
  default: async (question: { choices: Choice[] }) => {
    asked.push(question)
    const value = pick(question.choices)
    return value === undefined ? {} : { device: value }
  },
}))
const { selectAndroidDevice, selectIOSDevice } = await import('./selectDevice')

beforeEach(() => { asked = []; pick = (choices) => choices[0]?.value })

test('android lists only ready devices with model titles and returns the chosen serial', async () => {
  write('adb-devices.txt', 'List of devices attached\nemulator-5554\tdevice\nR58M123\tunauthorized\n0A1B2C\toffline\n192.168.1.20:5555\tdevice\n\n')
  write('model-emulator-5554.txt', 'sdk_gphone64_x86_64\r\n')
  write('model-192.168.1.20:5555.txt', 'Pixel 7a\n')
  pick = (choices) => choices[1]?.value
  const serial = await selectAndroidDevice(fake)
  console.log('ANDROID choices', JSON.stringify(asked[0]?.choices), 'selected', serial)
  expect(asked[0]?.choices).toEqual([
    { title: 'sdk_gphone64_x86_64 (emulator-5554)', value: 'emulator-5554' },
    { title: 'Pixel 7a (192.168.1.20:5555)', value: '192.168.1.20:5555' },
  ])
  expect(serial).toBe('192.168.1.20:5555')
})

test('android with no ready device throws without prompting', async () => {
  write('adb-devices.txt', 'List of devices attached\nR58M123\tunauthorized\n')
  await expect(selectAndroidDevice(fake)).rejects.toThrow('No Android device is connected')
  expect(asked.length).toBe(0)
})

test('android cancelled prompt throws No device selected', async () => {
  write('adb-devices.txt', 'List of devices attached\nemulator-5554\tdevice\n')
  write('model-emulator-5554.txt', 'sdk_gphone64_x86_64\n')
  pick = () => undefined
  await expect(selectAndroidDevice(fake)).rejects.toThrow('No device selected.')
})

test('ios lists connected physical iOS devices and booted iOS simulators only', async () => {
  const device = (udid: string, name: string, platform: string, reality: string | undefined, transport: string | undefined) => ({
    hardwareProperties: { udid, platform, ...(reality ? { reality } : {}) },
    deviceProperties: { name, osVersionNumber: '18.1' },
    connectionProperties: transport ? { transportType: transport } : {},
  })
  write('devicectl.json', JSON.stringify({ result: { devices: [
    device('PHONE-1', 'iPhone 12', 'iOS', 'physical', 'wired'),
    device('PHONE-OFF', 'Old iPhone', 'iOS', 'physical', undefined),
    device('WATCH-1', 'Apple Watch', 'watchOS', 'physical', 'localNetwork'),
  ] } }))
  write('simctl.json', JSON.stringify({ devices: {
    'com.apple.CoreSimulator.SimRuntime.iOS-18-1': [{ udid: 'SIM-1', name: 'iPhone 16', state: 'Booted' }],
    'com.apple.CoreSimulator.SimRuntime.watchOS-11-1': [{ udid: 'SIM-W', name: 'Apple Watch Series 10', state: 'Booted' }],
  } }))
  pick = (choices) => choices[1]?.value
  const udid = await selectIOSDevice(fake)
  console.log('IOS choices', JSON.stringify(asked[0]?.choices), 'selected', udid)
  expect(asked[0]?.choices).toEqual([
    { title: 'iPhone 12 (iOS 18.1)', value: 'PHONE-1' },
    { title: 'iPhone 16 (simulator)', value: 'SIM-1' },
  ])
  expect(udid).toBe('SIM-1')
})

test('ios with nothing available throws', async () => {
  write('devicectl.json', JSON.stringify({ result: { devices: [] } }))
  write('simctl.json', JSON.stringify({ devices: {} }))
  await expect(selectIOSDevice(fake)).rejects.toThrow('No iPhone is connected and no simulator is booted')
})

test('cli rejects --device with --list-devices', () => {
  const result = Bun.spawnSync([process.execPath, join(import.meta.dir, 'cli.ts'), 'ios', '--device', 'X', '--list-devices', '--root', fake], { stdout: 'pipe', stderr: 'pipe' })
  const stderr = result.stderr.toString()
  console.log('CLI exit', result.exitCode, 'stderr', stderr.trim())
  expect(result.exitCode).toBe(1)
  expect(stderr).toContain('Use either --device or --list-devices.')
})
