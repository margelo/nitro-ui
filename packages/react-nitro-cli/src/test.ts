import { resolve } from 'node:path'
import { runHarness } from 'react-nitro-harness/host'
import { z } from 'zod'
import { readAppConfig } from './appConfig'
import { buildAndroidApp, deviceOutput, findAdb, launcherActivity } from './buildAndroid'
import { buildIOSApp } from './buildIOS'

const platformSchema = z.enum(['ios', 'android'])
const millisecondsSchema = z.coerce.number().int().positive()

function parseOption<T>(schema: z.ZodType<T>, value: unknown, message: string): T {
  const result = schema.safeParse(value)
  if (result.success === false) throw new Error(message)
  return result.data
}
const simulatorsSchema = z.object({
  devices: z.record(z.string(), z.array(z.object({ udid: z.string(), name: z.string(), state: z.string() }))),
})

async function quiet(command: string[], root: string) {
  await deviceOutput(command, root)
}

// Selects the simulator named by --device, booting it if needed, or the booted one.
async function selectSimulator(requested: string | undefined, root: string) {
  const output = await deviceOutput(['xcrun', 'simctl', 'list', 'devices', 'available', '--json'], root)
  const contents: unknown = JSON.parse(output)
  const { devices } = simulatorsSchema.parse(contents)
  const simulators = Object.values(devices).flat()
  if (requested !== undefined) {
    const matches = simulators.filter((device) => device.udid === requested || device.name === requested)
    const [device] = matches
    if (device === undefined) throw new Error(`No available simulator has the UDID or name ${requested}. Run xcrun simctl list devices to see them.`)
    if (matches.length > 1) throw new Error(`Several simulators are named ${requested}. Pass a UDID instead.`)
    if (device.state !== 'Booted') {
      console.log(`Booting ${device.name}…`)
      await deviceOutput(['xcrun', 'simctl', 'bootstatus', device.udid, '-b'], root)
    }
    return device.udid
  }
  const booted = simulators.filter((device) => device.state === 'Booted')
  const [device] = booted
  if (device === undefined) throw new Error('Boot a simulator, or pass --device <simulator UDID or name>.')
  if (booted.length > 1) console.log(`Using ${device.name} (${device.udid}). Pass --device to choose another simulator.`)
  return device.udid
}

async function connectedAndroidDevice(adb: string, root: string) {
  const output = await deviceOutput([adb, 'devices'], root)
  const serials = output.split(/\r?\n/).slice(1).flatMap((line) => {
    const [serial, state] = line.trim().split(/\s+/)
    return serial !== undefined && state === 'device' ? [serial] : []
  })
  const [serial] = serials
  if (serial === undefined) throw new Error('Start an emulator or connect a device, or pass --device <adb serial>.')
  if (serials.length > 1) throw new Error(`Several Android devices are connected (${serials.join(', ')}). Pass --device <adb serial>.`)
  return serial
}

// Installing a large Debug APK takes many seconds on a phone, so skip it when the device already has the same APK.
async function installAndroidApp(adb: string, device: string, apk: string, applicationId: string, root: string) {
  const paths = await deviceOutput([adb, '-s', device, 'shell', 'pm', 'path', applicationId], root).catch(() => '')
  const installed = paths.split(/\r?\n/).filter((line) => line.startsWith('package:'))
  const [path] = installed
  if (installed.length === 1 && path !== undefined) {
    const remote = await deviceOutput([adb, '-s', device, 'shell', 'sha256sum', path.slice('package:'.length)], root).catch(() => '')
    const [remoteHash] = remote.split(/\s+/)
    const local = new Bun.CryptoHasher('sha256').update(await Bun.file(apk).arrayBuffer()).digest('hex')
    if (remoteHash === local) return
  }
  await quiet([adb, '-s', device, 'install', '-r', apk], root)
}

/** Builds the Debug app, installs it, and runs `*.harness.ts(x)` files inside it. */
export async function test(options: {
  root: string
  platform: string | undefined
  device: string | undefined
  patterns: string[]
  build: boolean
  testNamePattern: string | undefined
  testTimeout: string | undefined
  launchTimeout: string | undefined
}): Promise<void> {
  const { root, patterns, build } = options
  const platform = parseOption(platformSchema, options.platform, 'Specify --platform ios or --platform android.')
  const testTimeout = parseOption(millisecondsSchema, options.testTimeout ?? 5_000, '--test-timeout must be a positive number of milliseconds.')
  const launchTimeout = parseOption(millisecondsSchema, options.launchTimeout ?? 120_000, '--launch-timeout must be a positive number of milliseconds.')
  const config = await readAppConfig(root)
  const ignored = [resolve(root, config.ios.project), resolve(root, config.android.project), resolve(root, '.nitro')]
  let launch: (serverURL: string, port: number) => Promise<void>

  if (platform === 'ios') {
    const device = await selectSimulator(options.device, root)
    const app = await buildIOSApp({ root: root, release: false, device: device, build: build })
    await quiet(['xcrun', 'simctl', 'install', device, app.path], root)
    launch = async (serverURL) => {
      // The dev launcher opens a server passed as this launch argument instead of showing its list.
      await quiet(['xcrun', 'simctl', 'launch', '--terminate-running-process', device, app.bundleIdentifier, '-ReactNitroDevServerURL', serverURL], root)
    }
  } else {
    const adb = findAdb()
    const device = options.device ?? await connectedAndroidDevice(adb, root)
    const app = await buildAndroidApp({ root: root, release: false, device: device, abi: undefined, variant: undefined, build: build })
    await installAndroidApp(adb, device, app.apk, app.applicationId, root)
    const component = await launcherActivity(adb, device, app.applicationId, root)
    launch = async (serverURL, port) => {
      // The app reaches the server at localhost through the forwarded port.
      await quiet([adb, '-s', device, 'reverse', `tcp:${port}`, `tcp:${port}`], root)
      // -S stops a running instance first, so each launch starts a fresh process.
      await quiet([adb, '-s', device, 'shell', 'am', 'start', '-S', '-W', '-n', component, '--es', 'ReactNitroDevServerURL', serverURL], root)
    }
  }

  const summary = await runHarness({
    root: root,
    entry: resolve(root, config.entry),
    platform: platform,
    patterns: patterns,
    ignored: ignored,
    testNamePattern: options.testNamePattern,
    testTimeout: testTimeout,
    launchTimeout: launchTimeout,
    launch: launch,
  })
  if (summary.files.failed > 0) process.exitCode = 1
}
