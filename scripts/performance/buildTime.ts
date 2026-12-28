import { rm } from 'node:fs/promises'
import { loadavg } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { readAppConfig } from '../../packages/nitro-ui-cli/src/appConfig'
import { xcodebuildArguments } from '../../packages/nitro-ui-cli/src/buildIOS'
import { prepare } from '../../packages/nitro-ui-cli/src/prepare'
import { run } from '../../packages/nitro-ui-cli/src/run'

// Times clean native builds of an app: the build that follows a fresh clone or a deleted build directory.
//   bun scripts/performance/buildTime.ts --platform android [--release] [--source] [--runs 3] [--abi arm64-v8a]
//   bun scripts/performance/buildTime.ts --platform ios [--release] [--source] [--runs 3] [--arch arm64]
// `--source` compiles everything. Without it the build links the prebuilt native code that `nitro-ui prepare` finds.
// Each build waits until the one-minute load average is under `--max-load`, 2 unless given.
const root = resolve(import.meta.dir, '../..')
const cli = join(root, 'packages/nitro-ui-cli')
const { values } = parseArgs({
  options: {
    platform: { type: 'string' },
    app: { type: 'string' },
    release: { type: 'boolean', default: false },
    source: { type: 'boolean', default: false },
    runs: { type: 'string', default: '3' },
    abi: { type: 'string', default: 'arm64-v8a' },
    // One architecture is what a build for a single simulator compiles. Without it the build covers both.
    arch: { type: 'string' },
    'max-load': { type: 'string', default: '2' },
  },
})
const platform = values.platform
if (platform !== 'ios' && platform !== 'android') throw new Error('Use --platform ios or --platform android.')
const app = resolve(values.app ?? join(root, 'apps/example'))
const runs = Number(values.runs)
if (Number.isInteger(runs) === false || runs < 1) throw new Error('--runs takes a positive whole number.')
const maxLoad = Number(values['max-load'])
if (Number.isFinite(maxLoad) === false || maxLoad <= 0) throw new Error('--max-load takes a positive number.')
// `prepare` runs in this process, so it sees the variable. A command started from here would not.
if (values.source) process.env.NITRO_UI_PREBUILT = '0'
const config = await readAppConfig(app)

/** Another build that is still running or winding down would slow this one. */
async function idle(): Promise<void> {
  let waiting = false
  while (true) {
    const [load] = loadavg()
    if (load === undefined || load < maxLoad) return
    if (waiting === false) console.log(`Waiting for the load average to fall from ${load.toFixed(1)} to under ${maxLoad}.`)
    waiting = true
    await Bun.sleep(5_000)
  }
}

async function removeAll(paths: string[]): Promise<void> {
  for (const path of paths) await rm(path, { recursive: true, force: true })
}

/** Deletes the build outputs, prepares the app outside the measured time, and returns the build command. */
async function clean(): Promise<{ command: string[]; directory: string }> {
  if (platform === 'ios') {
    await removeAll([join(app, '.nitro/build')])
    await prepare(app, false, undefined)
    const command = xcodebuildArguments(app, config, values.release, 'generic/platform=iOS Simulator')
    if (values.arch !== undefined) command.push(`ARCHS=${values.arch}`)
    // Resolving the packages clones the remote ones, which depends on the network.
    await run([...command, '-resolvePackageDependencies'], app)
    return { command: [...command, 'build'], directory: app }
  }
  const project = resolve(app, config.android.project)
  const plugin = join(cli, 'android/gradle-plugin')
  await removeAll([
    join(app, '.nitro/android/cxx'), join(app, '.nitro/android/runtime-build'), join(app, '.nitro/android/apks'),
    join(project, config.android.module, 'build'), join(project, 'build'), join(project, '.gradle'), join(project, '.kotlin'),
    join(plugin, 'build'), join(plugin, '.gradle'), join(plugin, '.kotlin'),
  ])
  await prepare(app, false, undefined)
  const variant = values.release ? config.android.releaseVariant : config.android.debugVariant
  const capitalized = variant.charAt(0).toUpperCase() + variant.slice(1)
  const wrapper = join(project, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew')
  // A build without the daemon starts a new JVM, as the first build on a machine does.
  const command = [wrapper, '--no-daemon', `:${config.android.module}:record${capitalized}NitroUIApk`, `-PnitroUIAbis=${values.abi}`]
  return { command: command, directory: project }
}

const seconds: number[] = []
while (seconds.length < runs) {
  const { command, directory } = await clean()
  await idle()
  const start = performance.now()
  await run(command, directory)
  const elapsed = (performance.now() - start) / 1000
  seconds.push(elapsed)
  console.log(`Clean build ${seconds.length} of ${runs}: ${elapsed.toFixed(1)} s`)
}
const sorted = seconds.toSorted((left, right) => left - right)
const median = sorted[Math.floor((sorted.length - 1) / 2)]
const formatted = seconds.map((value) => value.toFixed(1))
const mode = values.source ? 'every source compiled' : 'prebuilt native code'
const configuration = values.release ? 'Release' : 'Debug'
console.log(`${platform} ${configuration}, ${mode}: ${formatted.join(', ')} s, median ${median?.toFixed(1)} s`)
