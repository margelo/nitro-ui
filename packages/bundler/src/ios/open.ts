import { spawn } from 'bun'
import { existsSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { startIOSLogs } from './logs'

type Device = { name: string; udid: string; state: string }

function isDevice(value: unknown): value is Device {
  return value != null && typeof value === 'object' &&
    'name' in value && typeof value.name === 'string' &&
    'udid' in value && typeof value.udid === 'string' &&
    'state' in value && typeof value.state === 'string'
}

export async function openIOS(entry: string, signal: AbortSignal) {
  async function run(command: string[], env = process.env) {
    const child = spawn(command, { signal, env, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' })
    // Read both pipes while the process runs so build output cannot block it.
    const [output, errors, exitCode] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    if (exitCode !== 0) throw new Error(output + errors || `${command[0]} failed.`)
    return output
  }

  const directory = dirname(dirname(resolve(entry)))
  const projects = (await readdir(directory)).filter((file) => file.endsWith('.xcodeproj'))
  const [projectName] = projects
  if (projects.length !== 1 || projectName == null) throw new Error('Expected one Xcode project next to src/.')
  const project = join(directory, projectName)
  const scheme = basename(project, '.xcodeproj')
  const response: unknown = JSON.parse(await run(['xcrun', 'simctl', 'list', 'devices', 'available', '--json']))
  if (response == null || typeof response !== 'object' || !('devices' in response) ||
      response.devices == null || typeof response.devices !== 'object' || Array.isArray(response.devices)) {
    throw new Error('Could not read available iOS simulators.')
  }
  const iphones = Object.values(response.devices).flatMap((devices) =>
    Array.isArray(devices) ? devices.filter(isDevice) : [],
  ).filter((device) => device.name.startsWith('iPhone'))
  const device = iphones.find((device) => device.state === 'Booted') ?? iphones[0]
  if (device == null) throw new Error('Install an iPhone simulator in Xcode first.')

  if (device.state !== 'Booted') await run(['xcrun', 'simctl', 'boot', device.udid])
  await run(['xcrun', 'simctl', 'bootstatus', device.udid, '-b'])

  const derivedData = join(directory, '.nitro', 'ios')
  console.log(`Building for ${device.name}…`)
  await run([
    'xcrun', 'xcodebuild', '-quiet', '-project', project, '-scheme', scheme,
    '-configuration', 'Debug', '-destination', `id=${device.udid}`,
    '-derivedDataPath', derivedData, 'build',
  ])
  const app = join(derivedData, 'Build', 'Products', 'Debug-iphonesimulator', `${scheme}.app`)
  const bundleId = (await run(['plutil', '-extract', 'CFBundleIdentifier', 'raw', '-o', '-', join(app, 'Info.plist')])).trim()
  const executable = (await run(['plutil', '-extract', 'CFBundleExecutable', 'raw', '-o', '-', join(app, 'Info.plist')])).trim()
  await run(['xcrun', 'simctl', 'install', device.udid, app])
  const container = (await run(['xcrun', 'simctl', 'get_app_container', device.udid, bundleId, 'data'])).trim()
  const installedApp = (await run(['xcrun', 'simctl', 'get_app_container', device.udid, bundleId, 'app'])).trim()
  const consoleFile = join(container, 'tmp', 'react-nitro.log')
  const stopLogs = await startIOSLogs(device.udid, join(installedApp, executable), consoleFile, signal)
  try {
    await run([
      'xcrun', 'simctl', 'launch', '--terminate-running-process',
      `--stdout=${consoleFile}`, `--stderr=${consoleFile}`, device.udid, bundleId,
    ], { ...process.env, SIMCTL_CHILD_NSUnbufferedIO: 'YES' })
    const developer = (await run(['xcode-select', '-p'])).trim()
    const deviceHub = resolve(developer, '../Applications/DeviceHub.app')
    const destination = existsSync(deviceHub)
      ? [deviceHub, `devices:///manage/select?id=${device.udid}`]
      : [join(developer, 'Applications/Simulator.app'), '--args', '-CurrentDeviceUDID', device.udid]
    await run(['open', '-a', ...destination])
    console.log('iOS app running.')
  } catch (error) {
    stopLogs()
    throw error
  }
}
