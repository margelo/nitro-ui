import { afterEach, expect, test as it } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { findTestFiles } from '../../nitro-ui-harness/src/host/findTestFiles'

const roots: string[] = []
const cwd = process.cwd()
afterEach(async () => {
  process.chdir(cwd)
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function createApp() {
  const root = await mkdtemp(join(tmpdir(), 'nitro-ui-probe-'))
  roots.push(root)
  await mkdir(join(root, '__tests__'))
  await mkdir(join(root, 'src/__tests__'), { recursive: true })
  for (const f of ['__tests__/fetch.harness.ts', '__tests__/fetch.harness.tsx', '__tests__/list.harness.ts', 'src/__tests__/fetch.harness.ts']) {
    await writeFile(join(root, f), '')
  }
  return root
}

const ids = async (root: string, pattern: string) => (await findTestFiles(root, 'ios', [pattern], [])).map((f) => f.id)

it('PROBE1 ./ path selects only the named file', async () => {
  const root = await createApp()
  const got = await ids(root, './__tests__/fetch.harness.ts')
  console.log('PROBE1 got', JSON.stringify(got))
  expect(got).toEqual(['__tests__/fetch.harness.ts'])
})

it('PROBE2 absolute path selects only the named file', async () => {
  const root = await createApp()
  const got = await ids(root, join(root, '__tests__/fetch.harness.ts'))
  console.log('PROBE2 got', JSON.stringify(got))
  expect(got).toEqual(['__tests__/fetch.harness.ts'])
})

it('PROBE3 regex starting with / still matches as before', async () => {
  const root = await createApp()
  const got = await ids(root, '/list')
  console.log('PROBE3 got', JSON.stringify(got))
  expect(got).toEqual(['__tests__/list.harness.ts'])
})

it('PROBE4 relative root with absolute pattern', async () => {
  const root = await createApp()
  process.chdir(dirname(root))
  const got = await ids(basename(root), join(root, '__tests__/list.harness.ts'))
  console.log('PROBE4 got', JSON.stringify(got))
  expect(got).toEqual(['__tests__/list.harness.ts'])
})

it('PROBE5 root with trailing slash and absolute pattern', async () => {
  const root = await createApp()
  const got = await ids(root + '/', join(root, '__tests__/list.harness.ts'))
  console.log('PROBE5 got', JSON.stringify(got))
  expect(got).toEqual(['__tests__/list.harness.ts'])
})

it('PROBE6 absolute path outside root is left as a regex and matches nothing', async () => {
  const root = await createApp()
  const got = await ids(root, '/elsewhere/__tests__/list.harness.ts')
  console.log('PROBE6 got', JSON.stringify(got))
  expect(got).toEqual([])
})
