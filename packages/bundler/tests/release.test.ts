import { afterEach, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { bundle } from '../src/bundle'
import { bundleRelease } from '../src/release'

const directories: string[] = []
afterEach(async () => {
  await Promise.all(directories.splice(0).map(path => rm(path, { recursive: true, force: true })))
})
async function fixture(code: string) {
  const directory = await mkdtemp(join(tmpdir(), 'nitro-bundler-test-'))
  directories.push(directory)
  const entry = join(directory, 'index.js')
  await writeFile(entry, code)
  return { entry, output: join(directory, 'main.hbc') }
}
test('development bundles retain source and select development branches', async () => {
  const { entry } = await fixture('globalThis.result = [process.env.NODE_ENV, __DEV__]')
  const { output } = await bundle(entry)
  const context = { result: undefined }
  runInNewContext(output[0]!.code, context)
  expect(context.result).toEqual(['development', true])
})
test('release selects production branches and emits real Hermes bytecode', async () => {
  const { entry, output } = await fixture('globalThis.result = [process.env.NODE_ENV, __DEV__]')
  const generated = await bundle(entry, undefined, 'release')
  const context = { result: undefined }
  runInNewContext(generated.output[0]!.code, context)
  expect(context.result).toEqual(['production', false])
  await bundleRelease(entry, output)
  // Hermes BytecodeFileFormat.h: magic header, not JavaScript with an .hbc suffix.
  expect((await readFile(output)).readBigUInt64LE()).toBe(0x1F1903C103BC1FC6n)
})
test('a failed bundle leaves the previous release artifact intact', async () => {
  const { entry, output } = await fixture('import missing from "not-an-installed-package"; missing()')
  await writeFile(output, 'previous artifact')
  await expect(bundleRelease(entry, output)).rejects.toThrow()
  expect(await readFile(output, 'utf8')).toBe('previous artifact')
})
test('native framework imports reuse its module instances and reject mismatches', async () => {
  const { entry } = await fixture('import { useState } from "react"; globalThis.result = useState')
  const framework = {id: 'test-framework', modules: ['react']}
  const { output } = await bundle(entry, undefined, 'release', framework)
  const useState = () => 'same function'
  const context = { __nitroFramework: {id: framework.id, modules: {react: {useState}}}, result: undefined }
  runInNewContext(output[0]!.code, context)
  expect(context.result).toBe(useState)
  expect(() => runInNewContext(output[0]!.code, {})).toThrow('Native framework mismatch')
  context.__nitroFramework.id = 'different-framework'
  expect(() => runInNewContext(output[0]!.code, context)).toThrow('Native framework mismatch')
})
