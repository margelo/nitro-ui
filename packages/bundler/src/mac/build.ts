import { spawn } from 'bun'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

/** The xcodebuild destination for the app running on this Mac with Mac Catalyst. */
const destination = 'platform=macOS,variant=Mac Catalyst'

/** The Xcode project of an app, as app.json's `ios` settings name it. */
export type MacProject = {
  project: string
  scheme: string
  /** The application target to launch, when the scheme builds several. */
  target: string | undefined
}

export type MacBuildOptions = {
  release: boolean
  derivedDataPath: string
  /** Shows xcodebuild's output as it runs. Otherwise it only appears when the build fails. */
  showOutput: boolean
  signal: AbortSignal
}

/** A built Mac app. */
export type MacApp = { path: string; executable: string; bundleIdentifier: string }

// A Mac build has to be signed even to run on this Mac, and automatic signing needs a development team for that.
// Without one, or without the team's certificate on this Mac, the build is signed to run locally, which needs no
// Apple account. Swift packages' resource bundles are signed as their own targets, so only command-line settings
// reach all of them.
const localSigning = ['DEVELOPMENT_TEAM=', 'CODE_SIGN_IDENTITY=-']

/** Whether xcodebuild failed because this Mac can't sign with the app's team, as when its certificate isn't installed. */
function isMissingSigningIdentity(output: string) {
  return output.includes('No signing certificate') || output.includes('requires a development team') || output.includes('No Account for Team')
}

type TargetSettings = { target: string; buildSettings: object }

function isTargetSettings(value: unknown): value is TargetSettings {
  return value != null && typeof value === 'object' &&
    'target' in value && typeof value.target === 'string' &&
    'buildSettings' in value && value.buildSettings != null && typeof value.buildSettings === 'object'
}

/** Reads a non-empty string build setting. */
function setting(settings: object, key: string): string | undefined {
  const value: unknown = Reflect.get(settings, key)
  return typeof value === 'string' && value !== '' ? value : undefined
}

function xcodebuildArguments(project: MacProject, options: MacBuildOptions) {
  return [
    'xcrun', 'xcodebuild', '-project', project.project, '-scheme', project.scheme,
    '-configuration', options.release ? 'Release' : 'Debug', '-destination', destination,
    '-derivedDataPath', options.derivedDataPath,
  ]
}

/** Runs xcodebuild and returns its output, showing it as it comes when `show` is set. */
async function xcodebuild(command: string[], show: boolean, signal: AbortSignal) {
  const child = spawn(command, { signal: signal, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' })
  async function read(stream: ReadableStream<Uint8Array>, target: NodeJS.WriteStream) {
    const decoder = new TextDecoder()
    let text = ''
    for await (const chunk of stream) {
      if (show) target.write(chunk)
      text += decoder.decode(chunk, { stream: true })
    }
    return text
  }
  const [stdout, stderr] = await Promise.all([read(child.stdout, process.stdout), read(child.stderr, process.stderr)])
  return { status: await child.exited, stdout: stdout, stderr: stderr }
}

// Reads the settings of the application target to launch, which the scheme or app.json's `ios.target` selects.
async function appSettings(project: MacProject, options: MacBuildOptions) {
  const result = await xcodebuild([...xcodebuildArguments(project, options), '-showBuildSettings', '-json', '-quiet'], false, options.signal)
  if (result.status !== 0) throw new Error(`Could not read the app settings from Xcode.\n${result.stderr}`)
  const response: unknown = JSON.parse(result.stdout)
  if (!Array.isArray(response)) throw new Error('Could not read the app settings from Xcode.')
  const apps = response.filter(isTargetSettings).filter((item) => {
    return setting(item.buildSettings, 'PRODUCT_TYPE') === 'com.apple.product-type.application' &&
      (project.target === undefined || item.target === project.target)
  })
  const [app] = apps
  if (apps.length !== 1 || app === undefined) throw new Error('Set ios.target in app.json to select the application target to launch.')
  return app.buildSettings
}

/** Finds the last build of the app for this Mac without building. */
export async function findMacBuild(project: MacProject, options: MacBuildOptions): Promise<MacApp> {
  const settings = await appSettings(project, options)
  const directory = setting(settings, 'TARGET_BUILD_DIR')
  const productName = setting(settings, 'FULL_PRODUCT_NAME')
  const executablePath = setting(settings, 'EXECUTABLE_PATH')
  const bundleIdentifier = setting(settings, 'PRODUCT_BUNDLE_IDENTIFIER')
  if (directory === undefined || productName === undefined || executablePath === undefined || bundleIdentifier === undefined) {
    throw new Error('Xcode reports no app product for the application target.')
  }
  const path = join(directory, productName)
  if (existsSync(join(path, 'Contents', 'Info.plist')) === false) throw new Error(`No Mac build at ${path}. Build the app first.`)
  return { path: path, executable: join(directory, executablePath), bundleIdentifier: bundleIdentifier }
}

/** Builds the app to run on this Mac, signing it to run locally when it can't be signed with the app's team. */
export async function buildMacApp(project: MacProject, options: MacBuildOptions): Promise<MacApp> {
  const team = setting(await appSettings(project, options), 'DEVELOPMENT_TEAM')
  const command = [...xcodebuildArguments(project, options), ...(options.showOutput ? [] : ['-quiet'])]
  const fail = (result: { status: number; stdout: string; stderr: string }) => {
    return new Error(options.showOutput ? `xcodebuild exited with status ${result.status}` : result.stdout + result.stderr)
  }
  const result = await xcodebuild([...command, ...(team === undefined ? localSigning : []), 'build'], options.showOutput, options.signal)
  if (result.status !== 0) {
    if (team === undefined || isMissingSigningIdentity(result.stdout + result.stderr) === false) throw fail(result)
    console.log(`This Mac has no certificate for the development team ${team}. Signing the build to run locally instead.`)
    const retry = await xcodebuild([...command, ...localSigning, 'build'], options.showOutput, options.signal)
    if (retry.status !== 0) throw fail(retry)
  }
  return findMacBuild(project, options)
}
