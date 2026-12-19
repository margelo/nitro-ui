import { afterEach, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createModule } from '../src/createModule'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

test('scaffolds a module whose spec, Swift and Kotlin agree on a readonly message property', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nitro-ui-create-module-'))
  roots.push(root)
  await writeFile(join(root, 'package.json'), '{}\n')
  await createModule(root, 'Greeter', false)
  const directory = join(root, 'Modules/Greeter')
  const spec = await readFile(join(directory, 'src/Greeter.nitro.ts'), 'utf8')
  const swift = await readFile(join(directory, 'ios/HybridGreeter.swift'), 'utf8')
  const kotlin = await readFile(join(directory, 'android/src/main/java/com/margelo/nitro/app/greeter/HybridGreeter.kt'), 'utf8')
  expect(spec).toContain('  readonly message: string\n')
  expect(swift).toContain('  let message = "Hello from Greeter"\n')
  expect(kotlin).toContain('  override val message = "Hello from Greeter"\n')
  for (const contents of [spec, swift, kotlin]) expect(contents).not.toContain('getMessage')
})
