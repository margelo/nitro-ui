import { expect } from 'nitro-ui-harness'
import { post, resultHost } from '../workloads'

export async function prepareMultipart(nonce: string) {
  const bytes = new Uint8Array(256 * 1024)
  bytes.fill(0x5a)
  const file = {
    type: 'application/octet-stream',
    name: 'data.bin',
    size: bytes.byteLength,
    slice(): never { throw new Error('Unexpected slice during upload') },
    async arrayBuffer() { return bytes.buffer },
  }
  const body = {
    append() { throw new Error('The benchmark form is read-only') },
    forEach(visit: (value: string | typeof file, name: string) => void) {
      visit('sample', 'title')
      visit(file, 'data')
    },
  }
  let acknowledgment = ''
  await post('/multipart-begin', { nonce: nonce })
  return {
    async run() {
      const response = await fetch(resultHost + '/multipart?nonce=' + nonce, { method: 'POST', body: body })
      acknowledgment = await response.text()
    },
    async verify() {
      expect(acknowledgment).toBe('received')
      await post('/multipart-end', { nonce: nonce })
    },
  }
}
