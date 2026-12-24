import { afterEach, expect, test as it } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { findTestFiles } from 'nitro-ui-harness/host'
import { test } from '../src/test'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function createApp() {
  const root = await mkdtemp(join(tmpdir(), 'nitro-ui-test-command-'))
  roots.push(root)
  await mkdir(join(root, '__tests__'))
  await writeFile(join(root, 'app.json'), '{ "name": "App" }')
  await writeFile(join(root, '__tests__/fetch.harness.ts'), '')
  await writeFile(join(root, '__tests__/list.harness.ts'), '')
  return root
}

it('file patterns may be paths starting with ./ or absolute paths under the app', async () => {
  const root = await createApp()
  const ids = async (pattern: string) => (await findTestFiles(root, 'ios', [pattern], [])).map((file) => file.id)
  expect(await ids('fetch')).toEqual(['__tests__/fetch.harness.ts'])
  expect(await ids('./__tests__/fetch.harness.ts')).toEqual(['__tests__/fetch.harness.ts'])
  expect(await ids(join(root, '__tests__/fetch.harness.ts'))).toEqual(['__tests__/fetch.harness.ts'])
  expect(await ids('^__tests__/l')).toEqual(['__tests__/list.harness.ts'])
})

it('a pattern that matches no file fails before the app is built', async () => {
  const root = await createApp()
  // With `build: false`, a run that got as far as the app would fail on the missing APK instead.
  const run = test({
    root: root,
    platform: 'android',
    device: 'emulator-5554',
    patterns: ['missing'],
    build: false,
    testNamePattern: undefined,
    testTimeout: undefined,
    launchTimeout: undefined,
    envFile: undefined,
  })
  await expect(run).rejects.toThrow('No *.harness.ts or *.harness.tsx files matching missing found for android.')
})
