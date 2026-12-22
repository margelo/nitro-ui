import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'

const cli = join(process.cwd(), 'packages/nitro-ui-cli/src/cli.ts')
const evidence = process.env.EVIDENCE_DIR ?? '/tmp'
const results: string[] = []
console.log('caseInsensitive=' + existsSync(cli.toUpperCase()))

async function run(label: string, useReal: boolean, upper: boolean) {
  const base = useReal ? await realpath(tmpdir()) : tmpdir()
  const workspace = await mkdtemp(join(base, 'nitro-probe-'))
  try {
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
    const typedRoot = join(dirname(workspace), upper ? basename(workspace).toUpperCase() : basename(workspace), 'app')
    const output = join(await realpath(join(workspace, 'app')), 'out.js')
    const child = Bun.spawn([process.execPath, cli, 'bundle', '--platform', 'ios', '--root', typedRoot, '--output', output], { cwd: join(workspace, 'app'), stdout: 'pipe', stderr: 'pipe' })
    const err = await new Response(child.stderr).text()
    const code = await child.exited
    await writeFile(join(evidence, label + '.stderr.txt'), err)
    let copies = -1
    if (code === 0) {
      const out = await readFile(output, 'utf8')
      copies = (out.match(/globalThis\.sharedCopies =/g) ?? []).length
    }
    results.push(`${label}: typedRoot=${typedRoot} exit=${code} sharedCopies=${copies}${code !== 0 ? ' err=' + err.slice(0, 200).replace(/\n/g, ' ') : ''}`)
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
}

await run('A_real_upper', true, true)
await run('B_symlinked_upper', false, true)
await run('C_symlinked_same', false, false)
console.log('tmpdir=' + tmpdir() + ' real=' + (await realpath(tmpdir())))
for (const r of results) console.log(r)
