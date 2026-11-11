const server = new URL(process.env.NITRO_DEV_SERVER_URL ?? 'http://localhost:8081')
if (server.protocol !== 'http:' || server.port === '') {
  throw new Error('NITRO_DEV_SERVER_URL must be an HTTP URL with a port.')
}

export const devServerURL = server.origin
export const devServerPort = Number(server.port)
