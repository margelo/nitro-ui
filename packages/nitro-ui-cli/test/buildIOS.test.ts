import { expect, mock, test } from 'bun:test'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const commands: string[][] = []
mock.module('../src/run', () => ({ run: async (command: string[]) => { commands.push(command) } }))
mock.module('../src/prepare', () => ({ prepare: async () => {} }))

const { buildIOS } = await import('../src/buildIOS')

// Reproduces margelo/nitro-ui#1229: a simulator app built without signing has no entitlements,
// so Keychain calls fail with -34018 (errSecMissingEntitlement). This test must fail until that is fixed.
test('simulator builds do not disable code signing', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nitro-ui-cli-'))
  await writeFile(join(root, 'app.json'), JSON.stringify({ name: 'Example' }))
  await buildIOS({ root: root, release: false, device: undefined, buildOnly: true })
  const [xcodebuild] = commands
  expect(xcodebuild).toContain('xcodebuild')
  expect(xcodebuild).not.toContain('CODE_SIGNING_ALLOWED=NO')
})
