import { expect, spyOn, test } from 'bun:test'
import { tmpdir } from 'node:os'
import { startTestServers } from '../src/test'

for (const hostname of ['0.0.0.0', '::', '127.0.0.1', '::1']) {
  test(`extra: server on ${hostname} is reused`, async () => {
    let server: ReturnType<typeof Bun.listen>
    try {
      server = Bun.listen({ hostname: hostname, port: 0, socket: { data() {} } })
    } catch (error) {
      console.log(`cannot bind ${hostname}: ${error}`)
      return
    }
    const spawn = spyOn(Bun, 'spawn')
    try {
      const stop = await startTestServers([{ command: ['definitely-not-a-test-server'], port: server.port }], tmpdir())
      stop()
      expect(spawn).not.toHaveBeenCalled()
    } finally {
      spawn.mockRestore()
      server.stop(true)
    }
  })
}
