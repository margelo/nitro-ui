// `react-nitro test` starts test-server/server.ts on this port (see `harness.servers` in app.json)
// and forwards the port to Android devices, so both platforms reach it on the loopback address.
const port = 9876

export const BASE = `http://127.0.0.1:${port}`
/** test-server/rawHeaders.ts, for responses whose headers Bun.serve rewrites. */
export const RAW_HEADERS_BASE = 'http://127.0.0.1:9877'
export const WS_BASE = `ws://127.0.0.1:${port}`

/** Returns what a promise rejected with. Fails if it resolves. */
export async function rejectionOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise
  } catch (error) {
    return error
  }
  throw new Error('Expected the promise to reject, but it resolved.')
}
