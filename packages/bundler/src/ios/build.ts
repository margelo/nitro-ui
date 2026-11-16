import { existsSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { run } from '../run'

type Device = { name: string; udid: string; state: string }
export type IOSBuild = { udid: string; app: string }

function isDevice(value: unknown): value is Device {
  return value != null && typeof value === 'object' &&
    'name' in value && typeof value.name === 'string' &&
    'udid' in value && typeof value.udid === 'string' &&
    'state' in value && typeof value.state === 'string'
}

async function findProject(entry: string) {
  const directory = dirname(dirname(resolve(entry)))
  const projects = (await readdir(directory)).filter((file) => file.endsWith('.xcodeproj'))
  const [projectName] = projects
  if (projects.length !== 1 || projectName == null) throw new Error('Expected one Xcode project next to src/.')
  const project = join(directory, projectName)
  return { project, scheme: basename(project, '.xcodeproj') }
}

function derivedDataPath(entry: string) {
  return join(dirname(dirname(resolve(entry))), '.nitro', 'ios')
}

function appPath(entry: string, scheme: string) {
  return join(derivedDataPath(entry), 'Build', 'Products', 'Debug-iphonesimulator', `${scheme}.app`)
}

/** Returns the booted iPhone simulator, or boots the first available one. */
async function bootIPhone(signal: AbortSignal) {
  const response: unknown = JSON.parse(await run(['xcrun', 'simctl', 'list', 'devices', 'available', '--json'], { signal }))
  if (response == null || typeof response !== 'object' || !('devices' in response) ||
      response.devices == null || typeof response.devices !== 'object' || Array.isArray(response.devices)) {
    throw new Error('Could not read available iOS simulators.')
  }
  const iphones = Object.values(response.devices).flatMap((devices) =>
    Array.isArray(devices) ? devices.filter(isDevice) : [],
  ).filter((device) => device.name.startsWith('iPhone'))
  const device = iphones.find((device) => device.state === 'Booted') ?? iphones[0]
  if (device == null) throw new Error('Install an iPhone simulator in Xcode first.')

  if (device.state !== 'Booted') await run(['xcrun', 'simctl', 'boot', device.udid], { signal })
  await run(['xcrun', 'simctl', 'bootstatus', device.udid, '-b'], { signal })
  return device
}

/** Builds the Debug app for a booted iPhone simulator. */
export async function buildIOS(entry: string, signal: AbortSignal): Promise<IOSBuild> {
  const { project, scheme } = await findProject(entry)
  const device = await bootIPhone(signal)
  console.log(`Building for ${device.name}…`)
  await run([
    'xcrun', 'xcodebuild', '-quiet', '-project', project, '-scheme', scheme,
    '-configuration', 'Debug', '-destination', `id=${device.udid}`,
    '-derivedDataPath', derivedDataPath(entry), 'build',
  ], { signal })
  return { udid: device.udid, app: appPath(entry, scheme) }
}

/** Returns the last Debug build for a booted iPhone simulator without building. */
export async function lastIOSBuild(entry: string, signal: AbortSignal): Promise<IOSBuild> {
  const { scheme } = await findProject(entry)
  const app = appPath(entry, scheme)
  if (existsSync(app) === false) throw new Error('No iOS build yet. Press i to build and open the app first.')
  const device = await bootIPhone(signal)
  return { udid: device.udid, app }
}
