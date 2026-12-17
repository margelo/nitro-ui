import { afterEach, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { xcconfigEnvSettings } from '../src/env'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

/** Reads an xcconfig value the way the PR describes Xcode reading it: `//` starts a comment, `$()` expands to nothing, ends are trimmed. */
function xcodeRead(raw: string): string {
  const comment = raw.indexOf('//')
  const kept = comment < 0 ? raw : raw.slice(0, comment)
  return kept.replaceAll('$()', '').trim()
}

const originals: Record<string, string> = {
  NITRO_PUBLIC_HTTP: 'https://api.example.com',
  NITRO_PUBLIC_FILE_URL: 'file:///tmp/app',
  NITRO_PUBLIC_FOUR: 'a////b',
}

test('values with runs of three or more slashes survive xcconfig comment parsing', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nitro-ui-xcconfig-slashes-'))
  roots.push(root)
  await writeFile(join(root, '.env'), Object.entries(originals).map(([k, v]) => `${k}=${v}`).join('\n'))
  const settings = xcconfigEnvSettings(root, undefined)
  const read: Record<string, string> = {}
  for (const line of settings) {
    const match = /^(NITRO_PUBLIC_[A-Z_]+) = (.*)$/.exec(line)
    if (match === null) continue
    console.log(`emitted: ${line}  -> xcode reads: ${JSON.stringify(xcodeRead(match[2]))}`)
    read[match[1]] = xcodeRead(match[2])
  }
  // Control: two slashes, the case the PR covers.
  expect(read.NITRO_PUBLIC_HTTP).toBe(originals.NITRO_PUBLIC_HTTP)
  expect(read.NITRO_PUBLIC_FILE_URL).toBe(originals.NITRO_PUBLIC_FILE_URL)
  expect(read.NITRO_PUBLIC_FOUR).toBe(originals.NITRO_PUBLIC_FOUR)
})
