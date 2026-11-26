import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'bun'
import { hermescPath } from 'react-nitro-hermes'
import { bundleDevClient } from '../src/bundle'

test('Hermes compiles the dev client', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'nitro-dev-client-test-'))
  try {
    const file = join(directory, 'client.js')
    await bundleDevClient(file)
    const compiler = spawn([hermescPath, '-emit-binary', '-out', join(directory, 'client.hbc'), file], { stdout: 'pipe', stderr: 'pipe' })
    const errors = await new Response(compiler.stderr).text()
    expect(errors).toBe('')
    expect(await compiler.exited).toBe(0)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
