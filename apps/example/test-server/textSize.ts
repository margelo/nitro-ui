// Changes the Dynamic Type size of the test simulator for __tests__/text-dynamic-type.ios.harness.tsx.
// `nitro-ui test` names the device in NITRO_UI_TEST_PLATFORM and NITRO_UI_TEST_DEVICE.
// The server puts the simulator's own size back when it stops. If it is killed first, run
// `xcrun simctl ui <device> content_size large`.

const device = process.env.NITRO_UI_TEST_PLATFORM === 'ios' ? process.env.NITRO_UI_TEST_DEVICE : undefined
const accessibilitySize = 'accessibility-extra-extra-extra-large'

function simctl(udid: string, ...args: string[]) {
  const result = Bun.spawnSync(['xcrun', 'simctl', 'ui', udid, 'content_size', ...args], { stdout: 'pipe', stderr: 'pipe' })
  if (result.exitCode !== 0) throw new Error(`xcrun simctl ui content_size failed: ${result.stderr.toString().trim()}`)
  return result.stdout.toString().trim()
}

/** The simulator's size before the first change, which `original` and stopping the server put back. */
let original: string | undefined

if (device !== undefined) {
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      try {
        if (original !== undefined) simctl(device, original)
      } catch (error) {
        console.error(`Could not restore the simulator text size: ${String(error)}`)
      }
      process.exit(0)
    })
  }
}

/** Handles `POST /text-size/<original|accessibility>`, which answers once the simulator has the new size. */
export function setTextSize(size: string): Response {
  if (device === undefined) {
    return new Response('Changing the text size needs an iOS simulator started by nitro-ui test.', { status: 501 })
  }
  if (size === 'original') {
    if (original !== undefined) simctl(device, original)
  } else if (size === 'accessibility') {
    original ??= simctl(device)
    simctl(device, accessibilitySize)
  } else {
    return new Response(`Unknown text size ${size}.`, { status: 400 })
  }
  return new Response(null, { status: 204 })
}
