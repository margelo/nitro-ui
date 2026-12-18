import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeDocsMarkdown } from './docsMarkdown'

test('the packaged migration guide preserves its callout and copyable prompt', async () => {
  const docs = join(import.meta.dir, '../docs/content/docs')
  const prefix = join(tmpdir(), 'nitro-ui-docs-')
  const destination = await mkdtemp(prefix)
  try {
    await writeDocsMarkdown(docs, destination)
    const path = join(destination, 'migrate-from-react-native.md')
    const file = Bun.file(path)
    const markdown = await file.text()
    expect(markdown).toContain('> **Use the migration skill**\n>\n> NitroUI ships a [migration skill]')
    expect(markdown).toContain('> ```text\n> Help me migrate this React Native or Expo app to NitroUI.')
    expect(markdown).toContain('verifying it against the original app.\n> ```\n\nStart with one screen')
  } finally {
    await rm(destination, { recursive: true, force: true })
  }
})
