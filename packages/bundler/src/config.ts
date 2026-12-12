const server = new URL(process.env.NITRO_DEV_SERVER_URL ?? 'http://localhost:8081')
if (server.protocol !== 'http:' || server.port === '') {
  throw new Error('NITRO_DEV_SERVER_URL must be an HTTP URL with a port.')
}

export let devServerURL = server.origin
export let devServerPort = Number(server.port)

/** Moves the dev server to another port and lets child processes use it. */
export function setDevServerPort(port: number): void {
  server.port = String(port)
  devServerPort = port
  devServerURL = server.origin
  process.env.NITRO_DEV_SERVER_URL = devServerURL
}
