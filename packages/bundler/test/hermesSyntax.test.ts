import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawn } from 'bun'
import { hermescPath } from 'nitro-hermes'
import { bundle } from '../src/bundle'

// Hermes rejects `async (...[a, b = {}]) => {}` with "invalid destructuring target",
// and @orpc/client 1.17 uses it. The bundler must emit code Hermes can compile.
test('Hermes compiles a bundled async arrow with a destructured rest parameter', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'nitro-hermes-syntax-test-'))
  try {
    const file = join(directory, 'main.js')
    await bundle(resolve(import.meta.dir, 'fixtures/hermesSyntax/asyncRestPattern.ts'), file, { platform: 'android' })
    const compiler = spawn([hermescPath, '-emit-binary', '-out', join(directory, 'main.hbc'), file], { stdout: 'pipe', stderr: 'pipe' })
    const errors = await new Response(compiler.stderr).text()
    expect(errors).toBe('')
    expect(await compiler.exited).toBe(0)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
