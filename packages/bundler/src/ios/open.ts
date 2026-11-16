import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { run } from '../run'
import type { IOSBuild } from './build'
import { startIOSLogs } from './logs'

/** Installs and launches a built app, streaming its logs to the terminal. */
export async function openIOS({ udid, app }: IOSBuild, signal: AbortSignal) {
  const bundleId = (await run(['plutil', '-extract', 'CFBundleIdentifier', 'raw', '-o', '-', join(app, 'Info.plist')], { signal })).trim()
  const executable = (await run(['plutil', '-extract', 'CFBundleExecutable', 'raw', '-o', '-', join(app, 'Info.plist')], { signal })).trim()
  await run(['xcrun', 'simctl', 'install', udid, app], { signal })
  const container = (await run(['xcrun', 'simctl', 'get_app_container', udid, bundleId, 'data'], { signal })).trim()
  const installedApp = (await run(['xcrun', 'simctl', 'get_app_container', udid, bundleId, 'app'], { signal })).trim()
  const consoleFile = join(container, 'tmp', 'react-nitro.log')
  const stopLogs = await startIOSLogs(udid, join(installedApp, executable), consoleFile, signal)
  try {
    await run([
      'xcrun', 'simctl', 'launch', '--terminate-running-process',
      `--stdout=${consoleFile}`, `--stderr=${consoleFile}`, udid, bundleId,
    ], { signal, env: { ...process.env, SIMCTL_CHILD_NSUnbufferedIO: 'YES' } })
    const developer = (await run(['xcode-select', '-p'], { signal })).trim()
    const deviceHub = resolve(developer, '../Applications/DeviceHub.app')
    const destination = existsSync(deviceHub)
      ? [deviceHub, `devices:///manage/select?id=${udid}`]
      : [join(developer, 'Applications/Simulator.app'), '--args', '-CurrentDeviceUDID', udid]
    await run(['open', '-a', ...destination], { signal })
    console.log('iOS app running.')
  } catch (error) {
    stopLogs()
    throw error
  }
}
