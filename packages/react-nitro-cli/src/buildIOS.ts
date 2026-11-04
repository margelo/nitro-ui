import { join, resolve } from 'node:path'
import { z } from 'zod'
import { readAppConfig } from './appConfig'
import { prepare } from './prepare'
import { run } from './run'

const buildSettingsSchema = z.array(z.object({
  target: z.string(),
  buildSettings: z.object({
    PRODUCT_TYPE: z.string().optional(),
    PRODUCT_BUNDLE_IDENTIFIER: z.string().optional(),
    TARGET_BUILD_DIR: z.string(),
    FULL_PRODUCT_NAME: z.string(),
  }),
}))

export async function buildIOS(options: {
  root: string
  release: boolean
  device: string | undefined
  buildOnly: boolean
}): Promise<void> {
  const { root, release, device, buildOnly } = options
  if (buildOnly === false && device === undefined) throw new Error('Specify --device <simulator UDID>, or use --build-only.')
  await prepare(root, false)
  const config = await readAppConfig(root)
  const project = resolve(root, config.ios.project)
  const derivedData = join(root, '.nitro/build')
  const configuration = release ? 'Release' : 'Debug'
  let destination = 'generic/platform=iOS Simulator'
  if (device !== undefined) destination = `platform=iOS Simulator,id=${device}`
  const arguments_ = [
    'xcodebuild', '-project', project, '-scheme', config.ios.scheme,
    '-configuration', configuration, '-destination', destination,
    '-derivedDataPath', derivedData, 'CODE_SIGNING_ALLOWED=NO',
  ]
  await run([...arguments_, 'build'], root)
  if (buildOnly || device === undefined) return
  const query = Bun.spawn([...arguments_, '-showBuildSettings', '-json', '-quiet'], { cwd: root, stdout: 'pipe', stderr: 'inherit' })
  const response = new Response(query.stdout)
  const contents: unknown = await response.json()
  const code = await query.exited
  if (code !== 0) throw new Error('Could not read the built app settings from Xcode.')
  const settings = buildSettingsSchema.parse(contents)
  const apps = settings.filter((item) => {
    return item.buildSettings.PRODUCT_TYPE === 'com.apple.product-type.application' &&
      (config.ios.target === undefined || item.target === config.ios.target)
  })
  const [app] = apps
  if (apps.length !== 1 || app === undefined) throw new Error('Set ios.target in app.json to select the application target to launch.')
  const bundleIdentifier = app.buildSettings.PRODUCT_BUNDLE_IDENTIFIER
  if (bundleIdentifier === undefined) throw new Error('The application target has no PRODUCT_BUNDLE_IDENTIFIER.')
  const path = join(app.buildSettings.TARGET_BUILD_DIR, app.buildSettings.FULL_PRODUCT_NAME)
  await run(['xcrun', 'simctl', 'install', device, path], root)
  await run(['xcrun', 'simctl', 'launch', device, bundleIdentifier], root)
}
