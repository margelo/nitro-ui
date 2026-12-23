import { afterAll, beforeAll, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const cli = join(import.meta.dir, '../src/cli.ts')
const isCaseInsensitive = existsSync(import.meta.path.toUpperCase())
let directory = ''
let workspace = ''

beforeAll(async () => {
  console.log(`PROBE caseInsensitive=${isCaseInsensitive}`)
  directory = await mkdtemp(join(await realpath(tmpdir()), 'nitro-ui-probe-'))
  workspace = join(directory, 'folder/workspace')
  const files: Record<string, string> = {
    'node_modules/shared/package.json': '{ "name": "shared", "version": "1.0.0", "main": "index.js" }',
    'node_modules/shared/index.js': 'globalThis.sharedCopies = (globalThis.sharedCopies ?? 0) + 1\nexport const shared = {}\n',
    'lib/package.json': '{ "name": "lib", "version": "1.0.0", "main": "index.js" }',
    'lib/index.js': "export { shared as fromLib } from 'shared'\n",
    'app/package.json': '{ "name": "app", "version": "1.0.0" }',
    'app/app.json': '{ "name": "App" }',
    'app/src/index.tsx': "import { shared } from 'shared'\nimport { fromLib } from 'lib'\nglobalThis.app = [shared, fromLib]\n",
  }
  for (const [name, contents] of Object.entries(files)) {
    const file = join(workspace, name)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, contents)
  }
  await symlink(join(workspace, 'lib'), join(workspace, 'node_modules/lib'), 'junction')
  await mkdir(join(directory, 'links'))
  await symlink(join(directory, 'FOLDER'), join(directory, 'links/miscased'), 'junction')
  await symlink(join(directory, 'FOLDER/WORKSPACE/APP'), join(directory, 'links/applink'), 'junction')
})

afterAll(async () => {
  if (directory !== '') await rm(directory, { recursive: true, force: true })
})

async function copies(label: string, args: string[], cwd: string, output: string) {
  const child = Bun.spawn([process.execPath, cli, 'bundle', '--platform', 'ios', ...args, '--output', output], { cwd, stdout: 'pipe', stderr: 'pipe' })
  const errors = await new Response(child.stderr).text()
  const code = await child.exited
  expect(code, errors).toBe(0)
  const count = (await readFile(output, 'utf8')).match(/globalThis\.sharedCopies =/g)?.length ?? 0
  console.log(`PROBE ${label}: exit=${code} copies=${count}`)
  return count
}

test.skipIf(isCaseInsensitive === false)('A plain folder typed with another casing bundles shared once', async () => {
  expect(await copies('A', ['--root', join(directory, 'FOLDER/WORKSPACE/app')], workspace, join(directory, 'a.js'))).toBe(1)
}, 60_000)

test.skipIf(isCaseInsensitive === false)('B root through a symlink with a miscased stored target bundles shared once', async () => {
  expect(await copies('B', ['--root', join(directory, 'links/miscased/workspace/app')], workspace, join(directory, 'b.js'))).toBe(1)
}, 60_000)

test.skipIf(isCaseInsensitive === false)('C miscased cwd without --root bundles shared once', async () => {
  expect(await copies('C', [], join(directory, 'FOLDER/WORKSPACE/app'), join(directory, 'c.js'))).toBe(1)
}, 60_000)

test.skipIf(isCaseInsensitive === false)('D correct casing control bundles shared once', async () => {
  expect(await copies('D', ['--root', join(workspace, 'app')], workspace, join(directory, 'd.js'))).toBe(1)
}, 60_000)

test.skipIf(isCaseInsensitive === false)('F root that is a symlink to a miscased target bundles shared once', async () => {
  expect(await copies('F', ['--root', join(directory, 'links/applink')], workspace, join(directory, 'f.js'))).toBe(1)
}, 60_000)
