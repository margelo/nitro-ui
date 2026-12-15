import { expect, test } from 'bun:test'
import { appendFileSync, chmodSync } from 'node:fs'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const cli = resolve(import.meta.dir, '../../nitro-ui-cli/src/bin.js')
const log = join(process.env.EVIDENCE_DIR ?? '/tmp', 'bun-run-env.log')

async function makeApp(files: Record<string, string>) {
  const app = await mkdtemp(join(import.meta.dir, 'bunrun-env-'))
  await mkdir(join(app, 'src'))
  await mkdir(join(app, 'node_modules/.bin'), { recursive: true })
  await writeFile(join(app, 'app.json'), '{ "name": "EnvTest" }')
  await writeFile(join(app, 'src/index.tsx'), 'globalThis.value = process.env.NITRO_PUBLIC_VALUE')
  await writeFile(join(app, 'package.json'), JSON.stringify({ name: 'envtest', private: true, scripts: { b: 'nitro-ui bundle --root . --platform ios --output main.js --asset-catalog Images.xcassets' } }))
  await symlink(cli, join(app, 'node_modules/.bin/nitro-ui'))
  for (const [name, content] of Object.entries(files)) await writeFile(join(app, name), content)
  return app
}

function cleanEnv(extra: Record<string, string> = {}) {
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !k.startsWith('NITRO_PUBLIC_') && k !== 'NODE_ENV') env[k] = v
  return { ...env, ...extra }
}

async function run(label: string, cmd: string[], app: string, env: Record<string, string>) {
  const child = Bun.spawn(cmd, { cwd: app, env, stdout: 'pipe', stderr: 'pipe' })
  const code = await child.exited
  const err = await new Response(child.stderr).text()
  let out = ''
  try { out = await Bun.file(join(app, 'main.js')).text() } catch {}
  const line = out.split('\n').find((l) => l.includes('globalThis.value')) ?? '<no line>'
  appendFileSync(log, `[${label}] exit=${code} line=${line.trim()}\nstderr: ${err.slice(-1500)}\n`)
  console.log(`[${label}] exit=${code} ${line.trim()}`)
  expect(code).toBe(0)
  return line
}

const precedenceFiles = { '.env.local': 'NITRO_PUBLIC_VALUE=from-local', '.env.development': 'NITRO_PUBLIC_VALUE=from-development' }

test('baseline: direct shebang, .env.development beats .env.local', async () => {
  chmodSync(cli, 0o755)
  const app = await makeApp(precedenceFiles)
  try { expect(await run('direct-precedence', [cli, 'bundle', '--root', app, '--platform', 'ios', '--output', join(app, 'main.js'), '--asset-catalog', join(app, 'Images.xcassets')], app, cleanEnv())).toContain('from-development') } finally { await rm(app, { recursive: true, force: true }) }
}, 90000)

test('bun run <bin.js>: .env.development beats .env.local', async () => {
  const app = await makeApp(precedenceFiles)
  try { expect(await run('bunrun-file-precedence', ['bun', 'run', cli, 'bundle', '--root', app, '--platform', 'ios', '--output', join(app, 'main.js'), '--asset-catalog', join(app, 'Images.xcassets')], app, cleanEnv())).toContain('from-development') } finally { await rm(app, { recursive: true, force: true }) }
}, 90000)

test('bun run <package script using nitro-ui bin>: .env.development beats .env.local', async () => {
  const app = await makeApp(precedenceFiles)
  try { expect(await run('bunrun-script-precedence', ['bun', 'run', 'b'], app, cleanEnv())).toContain('from-development') } finally { await rm(app, { recursive: true, force: true }) }
}, 90000)

test('bun run <package script> with NODE_ENV=production: Debug bundle must not see .env.production', async () => {
  const app = await makeApp({ '.env.production': 'NITRO_PUBLIC_VALUE=from-production-file' })
  try { expect(await run('bunrun-script-nodeenv', ['bun', 'run', 'b'], app, cleanEnv({ NODE_ENV: 'production' }))).toContain('void 0') } finally { await rm(app, { recursive: true, force: true }) }
}, 90000)
