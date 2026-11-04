import { join } from 'node:path'
import { readAppConfig } from './appConfig'
import { prepare } from './prepare'
import { run } from './run'

export async function buildIOS(options: {
  root: string
  release: boolean
  device: string | undefined
  buildOnly: boolean
}): Promise<void> {
  const { root, release, device, buildOnly } = options
  await prepare(root, false)
  const project = join(root, '.nitro/ios/ReactNitro.xcodeproj')
  const derivedData = join(root, '.nitro/build')
  const configuration = release ? 'Release' : 'Debug'
  let destination = 'generic/platform=iOS Simulator'
  if (device !== undefined) destination = `platform=iOS Simulator,id=${device}`
  if (buildOnly === false && device === undefined) throw new Error('Specify --device <simulator UDID>, or use --build-only.')
  await run([
    'xcodebuild', '-project', project, '-scheme', 'ReactNitro',
    '-configuration', configuration, '-destination', destination,
    '-derivedDataPath', derivedData, 'CODE_SIGNING_ALLOWED=NO', 'build',
  ], root)
  if (buildOnly || device === undefined) return
  const app = join(derivedData, `Build/Products/${configuration}-iphonesimulator/ReactNitro.app`)
  await run(['xcrun', 'simctl', 'install', device, app], root)
  const config = await readAppConfig(root)
  await run(['xcrun', 'simctl', 'launch', device, config.bundleIdentifier], root)
}
