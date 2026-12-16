import { expect, spyOn, test } from 'bun:test'
import { tmpdir } from 'node:os'
import { startTestServers } from '../src/test'

for (const hostname of ['::1', '127.0.0.1']) {
  test(`compare: server only on ${hostname} is reused without spawning`, async () => {
    const server = Bun.listen({ hostname: hostname, port: 0, socket: { data() {} } })
    const spawn = spyOn(Bun, 'spawn').mockImplementation((() => { throw new Error(`spawned for ${hostname}`) }) as any)
    try {
      let error: unknown = undefined
      try {
        const stop = await startTestServers([{ command: ['definitely-not-a-test-server'], port: server.port }], tmpdir())
        stop()
      } catch (e) {
        error = e
      }
      expect(spawn).not.toHaveBeenCalled()
      expect(error).toBeUndefined()
    } finally {
      spawn.mockRestore()
      server.stop(true)
    }
  })
}
