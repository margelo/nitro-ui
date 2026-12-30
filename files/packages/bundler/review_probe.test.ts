import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { lastIOSBuild } from './src/ios/build'

test('probe message', async () => {
  const root = await mkdtemp(join(tmpdir(), 'probe-'))
  try {
    let message = ''
    try { await lastIOSBuild(root, { project: '/abs/FieldNotes/ios/NitroUI.xcodeproj', scheme: 'NitroUI' }, new AbortController().signal) } catch (e) { message = (e as Error).message; console.log('NAME=' + (e as Error).name) }
    console.log('MESSAGE_START\n' + message + '\nMESSAGE_END')
    expect(message.length).toBeGreaterThan(0)
  } finally { await rm(root, { recursive: true, force: true }) }
})
