import { spawn } from 'bun'
import { writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { devServerPort } from '../config'
import type { IOSProject } from '../ios/build'
import { run } from '../run'
import { buildMacApp, findMacBuild, type MacApp, type MacBuildOptions } from './build'

function buildOptions(entry: string, signal: AbortSignal): MacBuildOptions {
  return { release: false, derivedDataPath: join(dirname(dirname(resolve(entry))), '.nitro', 'mac'), showOutput: false, signal: signal }
}

/** Builds the Debug app to run on this Mac with Mac Catalyst. */
export function buildMac(entry: string, ios: IOSProject, signal: AbortSignal): Promise<MacApp> {
  console.log('Building for this Mac…')
  return buildMacApp(ios, buildOptions(entry, signal))
}

/** Returns the last Debug build for this Mac without building. */
export async function lastMacBuild(entry: string, ios: IOSProject, signal: AbortSignal): Promise<MacApp> {
  try {
    return await findMacBuild(ios, buildOptions(entry, signal))
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('No Mac build')) throw new Error('No Mac build yet. Press d to build and open the app first.')
    throw error
  }
}

let stopLogs: (() => void) | undefined

/** Opens a built app on this Mac, replacing a running copy, and streams its output to the terminal. */
export async function openMac(app: MacApp, signal: AbortSignal) {
  // Each open starts a fresh process, as a simulator launch does. pkill fails when no copy is running.
  await run(['pkill', '-f', app.executable], { signal }).catch(() => undefined)

  stopLogs?.()
  // macOS doesn't let the app open a file in a protected folder such as Desktop, where the project may be.
  const consoleFile = join(tmpdir(), `nitro-ui-mac-${process.pid}.log`)
  await writeFile(consoleFile, '')
  const logs = new AbortController()
  stopLogs = () => logs.abort()
  const logSignal = AbortSignal.any([signal, logs.signal])
  // File redirection lets the CLI stop reading without terminating the app.
  spawn(['tail', '-f', '-n', '+1', consoleFile], { signal: logSignal, stdin: 'ignore', stdout: 'inherit', stderr: 'inherit' })
  try {
    await run([
      'open', '-n', '--stdout', consoleFile, '--stderr', consoleFile, app.path,
      // The dev launcher opens this server instead of showing its list.
      '--args', '-NitroUIDevServerURL', `http://localhost:${devServerPort}`,
    ], { signal })
    console.log('Mac app running.')
  } catch (error) {
    logs.abort()
    throw error
  }
}
