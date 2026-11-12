import { spawn } from 'bun'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { devServerPort } from '../config'

let session: AbortController | undefined

export async function openAndroid(entry: string, signal: AbortSignal) {
  async function run(command: string[], cwd?: string) {
    const child = spawn(command, { signal, cwd, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' })
    // Read both pipes while the process runs so build output cannot block it.
    const [output, errors, exitCode] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    if (exitCode !== 0) throw new Error(output + errors || `${command[0]} failed.`)
    return output
  }

  const adb = Bun.which('adb')
  if (adb == null) throw new Error('Add the Android SDK platform-tools directory to PATH so the dev server can run adb.')
  // After its header, `adb devices` prints one "<serial>\t<state>" line per device.
  const devices = (await run([adb, 'devices'])).split('\n').slice(1)
    .map((line) => line.trim().split('\t'))
    .filter(([, state]) => state === 'device')
  const [device] = devices
  const serial = device?.[0]
  if (serial == null) throw new Error('Connect an Android device or start an emulator first.')
  // The app's "This computer (USB)" server reaches the dev server through this.
  await run([adb, '-s', serial, 'reverse', `tcp:${devServerPort}`, `tcp:${devServerPort}`])
  const model = (await run([adb, '-s', serial, 'shell', 'getprop', 'ro.product.model'])).trim()

  const root = dirname(dirname(resolve(entry)))
  console.log(`Building for ${model}…`)
  // The CLI's Android build installs and opens the app.
  await run([join(root, 'node_modules', '.bin', 'react-nitro'), 'android', '--device', serial], root)
  startAndroidLogs(adb, serial, signal)
  console.log('Android app running.')
}

const levels: Record<string, string> = { V: 'verbose', D: 'debug', I: 'info', W: 'warning', E: 'error', F: 'fault' }

/** Replaces the CLI's Android log session after a successful build. */
function startAndroidLogs(adb: string, serial: string, shutdown: AbortSignal) {
  session?.abort()
  const controller = new AbortController()
  session = controller
  const signal = AbortSignal.any([shutdown, controller.signal])
  // `ReactNitro` is the JavaScript console and `ReactNitroDev` the dev tools. `-T 1` skips older lines.
  const logs = spawn([adb, '-s', serial, 'logcat', '-v', 'tag', '-T', '1', 'ReactNitro:V', 'ReactNitroDev:V', '*:S'], {
    signal, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe',
  })
  const errors = new Response(logs.stderr).text()

  async function forward() {
    // `-v tag` prints "<level>/<tag>: <message>".
    for await (const line of createInterface({ input: Readable.from(logs.stdout) })) {
      const match = /^([VDIWEF])\/(ReactNitro|ReactNitroDev)\s*: (.*)$/.exec(line)
      if (match == null) continue
      const [, level, tag, message] = match
      console.log(`[${tag === 'ReactNitro' ? 'JS' : 'Android'}] ${levels[level!]} ${message}`)
    }
    if (signal.aborted === false) throw new Error((await errors).trim() || 'Android log stream stopped.')
  }

  forward().catch((error) => {
    if (signal.aborted === false) console.error(error)
  })
}
