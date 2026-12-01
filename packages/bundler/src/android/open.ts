import { dirname, join, resolve } from 'node:path'
import { devServerPort } from '../config'
import { run } from '../run'

export function buildAndOpenAndroid(entry: string, signal: AbortSignal) {
  return startAndroid(entry, signal, true)
}

/** Launches the installed app without building or reinstalling it. */
export function openAndroid(entry: string, signal: AbortSignal) {
  return startAndroid(entry, signal, false)
}

async function startAndroid(entry: string, signal: AbortSignal, build: boolean) {
  const adb = Bun.which('adb')
  if (adb == null) throw new Error('Add the Android SDK platform-tools directory to PATH so the dev server can run adb.')
  // After its header, `adb devices` prints one "<serial>\t<state>" line per device.
  const devices = (await run([adb, 'devices'], { signal })).split('\n').slice(1)
    .map((line) => line.trim().split('\t'))
    .filter(([, state]) => state === 'device')
  const [device] = devices
  const serial = device?.[0]
  if (serial == null) throw new Error('Connect an Android device or start an emulator first.')
  // The app's "This computer (USB)" server reaches the dev server through this.
  await run([adb, '-s', serial, 'reverse', `tcp:${devServerPort}`, `tcp:${devServerPort}`], { signal })
  const model = (await run([adb, '-s', serial, 'shell', 'getprop', 'ro.product.model'], { signal })).trim()

  const root = dirname(dirname(resolve(entry)))
  console.log(build ? `Building for ${model}…` : `Opening on ${model}…`)
  // The CLI's Android build installs and opens the app.
  const command = [join(root, 'node_modules', '.bin', 'nitro-ui'), 'android', '--device', serial]
  if (build === false) command.push('--launch-only')
  await run(command, { signal, cwd: root })
  console.log('Android app running.')
}
