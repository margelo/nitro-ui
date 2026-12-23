import { test } from 'bun:test'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const cli = join(import.meta.dir, '../src/cli.ts')
const isCaseInsensitive = existsSync(import.meta.path.toUpperCase())

async function workspaceIn(directory: string) {
  const workspace = join(directory, 'folder/workspace')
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
  return workspace
}

async function run(label: string, args: string[], cwd: string, output: string) {
  const child = Bun.spawn([process.execPath, cli, 'bundle', '--platform', 'ios', ...args, '--output', output], { cwd, stdout: 'pipe', stderr: 'pipe' })
  const errors = await new Response(child.stderr).text()
  const code = await child.exited
  let copies = -1
  try { copies = (await readFile(output, 'utf8')).match(/globalThis\.sharedCopies =/g)?.length ?? 0 } catch {}
  console.log(`PROBE ${label}: exit=${code} copies=${copies}${code === 0 ? '' : ' stderr=' + errors.slice(0, 300).replace(/\n/g, ' | ')}`)
}

test('probe casing cases', async () => {
  console.log(`PROBE caseInsensitive=${isCaseInsensitive}`)
  if (!isCaseInsensitive) return
  const directory = await mkdtemp(join(await realpath(tmpdir()), 'nitro-ui-probe-'))
  try {
    const workspace = await workspaceIn(directory)
    await mkdir(join(directory, 'links'))
    await symlink(join(directory, 'FOLDER'), join(directory, 'links/miscased'), 'junction')
    await symlink(join(directory, 'FOLDER/WORKSPACE/APP'), join(directory, 'links/applink'), 'junction')
    await run('A plain folder typed FOLDER/WORKSPACE', ['--root', join(directory, 'FOLDER/WORKSPACE/app')], workspace, join(directory, 'a.js'))
    await run('B symlink with miscased target, root typed correctly', ['--root', join(directory, 'links/miscased/workspace/app')], workspace, join(directory, 'b.js'))
    await run('C no --root, cwd miscased', [], join(directory, 'FOLDER/WORKSPACE/app'), join(directory, 'c.js'))
    await run('D correct casing control', ['--root', join(workspace, 'app')], workspace, join(directory, 'd.js'))
    await run('F root is symlink with miscased target', ['--root', join(directory, 'links/applink')], workspace, join(directory, 'f.js'))
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}, 120_000)
