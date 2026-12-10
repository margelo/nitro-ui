import { join, resolve } from 'node:path'
import { buildMacApp as buildMacAppWithXcode, devServerPort, findMacBuild, type MacApp, type MacProject } from 'nitro-ui-bundler/internal'
import { z } from 'zod'
import { readAppConfig, type AppConfig } from './appConfig'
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

/** A built simulator app. */
export type IOSApp = { path: string; bundleIdentifier: string }

/**
 * Builds the app for a simulator, or with `build: false` only locates the last build, and returns its bundle.
 */
export async function buildIOSApp(options: { root: string; release: boolean; device: string; build: boolean }): Promise<IOSApp> {
  const { root, release, device, build } = options
  if (build) await prepare(root, false)
  const config = await readAppConfig(root)
  const arguments_ = xcodebuildArguments(root, config, release, `platform=iOS Simulator,id=${device}`)
  if (build) await run([...arguments_, 'build'], root)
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
  if (await Bun.file(join(path, 'Info.plist')).exists() === false) throw new Error(`No build at ${path}. Build the app first.`)
  return { path: path, bundleIdentifier: bundleIdentifier }
}

function xcodebuildArguments(root: string, config: AppConfig, release: boolean, destination: string) {
  return [
    'xcodebuild', '-project', resolve(root, config.ios.project), '-scheme', config.ios.scheme,
    '-configuration', release ? 'Release' : 'Debug', '-destination', destination,
    '-derivedDataPath', join(root, '.nitro/build'),
  ]
}

export async function buildIOS(options: {
  root: string
  release: boolean
  device: string | undefined
  buildOnly: boolean
}): Promise<void> {
  const { root, release, device, buildOnly } = options
  if (buildOnly === false && device === undefined) throw new Error('Specify --device <simulator UDID>, or use --build-only.')
  if (buildOnly || device === undefined) {
    await prepare(root, false)
    const config = await readAppConfig(root)
    const destination = device === undefined ? 'generic/platform=iOS Simulator' : `platform=iOS Simulator,id=${device}`
    await run([...xcodebuildArguments(root, config, release, destination), 'build'], root)
    return
  }
  const app = await buildIOSApp({ root: root, release: release, device: device, build: true })
  await run(['xcrun', 'simctl', 'install', device, app.path], root)
  const launch = ['xcrun', 'simctl', 'launch', device, app.bundleIdentifier]
  // The dev launcher opens this server instead of showing its list. The simulator shares the Mac's localhost.
  if (release === false) launch.push('-NitroUIDevServerURL', `http://localhost:${devServerPort}`)
  await run(launch, root)
}

/**
 * Builds the app to run on this Mac with Mac Catalyst, or with `build: false` only locates the last build, and returns its bundle.
 */
export async function buildMacApp(options: { root: string; release: boolean; build: boolean }): Promise<MacApp> {
  const { root, release, build } = options
  if (build) await prepare(root, false)
  const config = await readAppConfig(root)
  const project: MacProject = { project: resolve(root, config.ios.project), scheme: config.ios.scheme, target: config.ios.target }
  const macOptions = { release: release, derivedDataPath: join(root, '.nitro/build'), showOutput: true, signal: new AbortController().signal }
  return build ? buildMacAppWithXcode(project, macOptions) : findMacBuild(project, macOptions)
}

export async function buildMac(options: { root: string; release: boolean; buildOnly: boolean }): Promise<void> {
  const { root, release, buildOnly } = options
  const app = await buildMacApp({ root: root, release: release, build: true })
  if (buildOnly) return
  // -n opens a new instance, so the app picks up the launch arguments even when an older build is still open.
  const launch = ['open', '-n', app.path]
  // The dev launcher opens this server instead of showing its list.
  if (release === false) launch.push('--args', '-NitroUIDevServerURL', `http://localhost:${devServerPort}`)
  await run(launch, root)
}
