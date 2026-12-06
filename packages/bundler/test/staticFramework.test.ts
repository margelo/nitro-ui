import { expect, test } from 'bun:test'
import { resolve } from 'node:path'
import type { BundleOptions } from '../src/bundle'
import * as staticFramework from '../src/staticFramework'

const options: BundleOptions = { mode: 'production', platform: 'android' }
const v1 = resolve(import.meta.dir, 'fixtures/staticFramework/text.tsx')
const v2 = resolve(import.meta.dir, 'fixtures/staticFramework/colorScheme.tsx')

/** The ID the native framework installs, which app bytecode checks before it starts. */
async function installedId(entry: string) {
  const { framework } = await staticFramework.splitStaticFramework(entry, options)
  return /__nitroUIFramework = \{ id: "([0-9a-f]{64})"/.exec(framework)?.[1]
}

test('app bytecode that imports more of a framework package runs on the framework built before', async () => {
  const before = await installedId(v1)
  const after = await installedId(v2)
  expect(before).toMatch(/^[0-9a-f]{64}$/)
  expect(after).toBe(before)
})

test('staticFrameworkId returns the ID a Release build gives the framework', async () => {
  const computed = await staticFramework.staticFrameworkId(v2, options)
  expect(await installedId(v1)).toBe(computed)
})
