import { expect, test } from 'bun:test'
import { resolve } from 'node:path'
import type { BundleError } from 'rolldown'
import { bundle } from '../src/bundle'

const root = resolve(import.meta.dir, 'fixtures/syntaxErrors')

async function buildError(file: string) {
  return bundle(file, undefined, { platform: 'ios' }).then(
    () => { throw new Error(`Expected ${file} to fail to build.`) },
    (error: BundleError) => error,
  )
}

// The dev error sheet shows the source of a syntax error only when the build error has its location.
test.each([
  ['platform.ts', 'a file that imports nitro-ui-core'],
  ['Broken.nitro.ts', 'a Nitro spec'],
  ['component.tsx', 'a file the React Compiler runs on'],
])('a syntax error in %s, %s, keeps its location', async (fixture) => {
  const file = resolve(root, fixture)
  const error = await buildError(file)
  const diagnostic = error.errors?.find((error) => error.loc?.file != null)
  expect(diagnostic?.loc).toMatchObject({ file: file, line: 3 })
})
