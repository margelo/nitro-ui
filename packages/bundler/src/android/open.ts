import { spawn } from 'bun'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { run } from '../run'

let session: AbortController | undefined

export function buildAndOpenAndroid(root: string, signal: AbortSignal) {
  return startAndroid(root, signal, true)
}

/** Launches the installed app without building or reinstalling it. */
export function openAndroid(root: string, signal: AbortSignal) {
  return startAndroid(root, signal, false)
}

async function startAndroid(root: string, signal: AbortSignal, build: boolean) {
  const adb = Bun.which('adb')
  if (adb == null) throw new Error('Add the Android SDK platform-tools directory to PATH so the dev server can run adb.')
  // After its header, `adb devices` prints one "<serial>\t<state>" line per device.
  const devices = (await run([adb, 'devices'], { signal })).split('\n').slice(1)
    .map((line) => line.trim().split('\t'))
    .filter(([, state]) => state === 'device')
  const [device] = devices
  const serial = device?.[0]
  if (serial == null) throw new Error('Connect an Android device or start an emulator first.')
  const model = (await run([adb, '-s', serial, 'shell', 'getprop', 'ro.product.model'], { signal })).trim()

  console.log(build ? `Building for ${model}…` : `Opening on ${model}…`)
  // The CLI's Android build installs and opens the app.
  const command = [join(root, 'node_modules', '.bin', 'nitro-ui'), 'android', '--device', serial]
  if (build === false) command.push('--launch-only')
  // Bun.spawn snapshots the environment, so pass the dev server port explicitly.
  await run(command, { signal, cwd: root, env: process.env })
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
  // `NitroUI` is the JavaScript console and `NitroUIDev` the dev tools. `-T 1` skips older lines.
  const logs = spawn([adb, '-s', serial, 'logcat', '-v', 'tag', '-T', '1', 'NitroUI:V', 'NitroUIDev:V', '*:S'], {
    signal, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe',
  })
  const errors = new Response(logs.stderr).text()

  async function forward() {
    // `-v tag` prints "<level>/<tag>: <message>".
    for await (const line of createInterface({ input: Readable.from(logs.stdout) })) {
      const match = /^([VDIWEF])\/(NitroUI|NitroUIDev)\s*: (.*)$/.exec(line)
      if (match == null) continue
      const [, level, tag, message] = match
      console.log(`[${tag === 'NitroUI' ? 'JS' : 'Android'}] ${levels[level!]} ${message}`)
    }
    if (signal.aborted === false) throw new Error((await errors).trim() || 'Android log stream stopped.')
  }

  forward().catch((error) => {
    if (signal.aborted === false) console.error(error)
  })
}
