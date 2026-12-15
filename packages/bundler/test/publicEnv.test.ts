import { afterEach, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { build } from 'rolldown'
import type { BundleMode } from '../src/bundle'
import { inlinePublicEnv, readPublicEnv } from '../src/publicEnv'

const root = resolve(import.meta.dir, 'fixtures/publicEnv')
const cli = resolve(import.meta.dir, '../../nitro-ui-cli/src/bin.js')
const shell = { ...process.env }

afterEach(() => {
  for (const key of Object.keys(process.env)) if (!(key in shell)) delete process.env[key]
  Object.assign(process.env, shell)
})

async function bundledCode(fixture: string, mode: BundleMode) {
  const result = await build({ input: resolve(root, fixture), plugins: [inlinePublicEnv(readPublicEnv(root, mode))], write: false })
  return result.output[0].code
}

test('production builds use .env.production over .env and keep private keys out', async () => {
  const code = await bundledCode('app.js', 'production')
  expect(code).toContain('"https://prod.example.com"')
  expect(code).toContain('"from-env"')
  expect(code).not.toContain('dev.example.com')
  expect(code).not.toContain('private-secret')
})

test('development builds use .env.development', async () => {
  const code = await bundledCode('app.js', 'development')
  expect(code).toContain('"https://dev.example.com"')
  expect(code).toContain('"from-development"')
})

test('a shell value wins over every file', async () => {
  process.env.NITRO_PUBLIC_API_URL = 'https://shell.example.com'
  const code = await bundledCode('app.js', 'production')
  expect(code).toContain('"https://shell.example.com"')
  expect(code).not.toContain('prod.example.com')
})

test('a shell value wins even when another mode\'s file has the same value', async () => {
  process.env.NITRO_PUBLIC_API_URL = 'https://dev.example.com'
  const code = await bundledCode('app.js', 'production')
  expect(code).toContain('"https://dev.example.com"')
  expect(code).not.toContain('prod.example.com')
})

test('the CLI doesn\'t let Bun load .env files into the environment', async () => {
  const app = await mkdtemp(join(import.meta.dir, 'cli-env-'))
  try {
    await mkdir(join(app, 'src'))
    await writeFile(join(app, 'app.json'), '{ "name": "EnvTest" }')
    await writeFile(join(app, 'src/index.tsx'), 'globalThis.value = process.env.NITRO_PUBLIC_VALUE')
    // Bun loads `.env.production` when NODE_ENV is production. A Debug bundle must not see it.
    await writeFile(join(app, '.env.production'), 'NITRO_PUBLIC_VALUE=from-production-file')
    const output = join(app, 'main.js')
    const child = Bun.spawn([cli, 'bundle', '--root', app, '--platform', 'ios', '--output', output, '--asset-catalog', join(app, 'Images.xcassets')], {
      cwd: app,
      env: { ...process.env, NODE_ENV: 'production' },
      stdout: 'ignore',
      stderr: 'inherit',
    })
    expect(await child.exited).toBe(0)
    expect(await Bun.file(output).text()).toContain('globalThis.value = void 0')
  } finally {
    await rm(app, { recursive: true, force: true })
  }
}, 60000)

test('unset variables become undefined even where a local is named undefined', async () => {
  const code = await bundledCode('app.js', 'production')
  expect(code).toContain('return process.env.NITRO_PUBLIC_API_URL')
  expect(code).not.toContain('NITRO_PUBLIC_MISSING')
  const hidden = new Function(`${code.replace('console.log(shadowed, hidden)', 'return hidden')}`)() as () => unknown
  expect(hidden()).toBeUndefined()
})

test('assigning a public variable fails the build', async () => {
  await expect(bundledCode('assign.js', 'production')).rejects.toThrow('process.env.NITRO_PUBLIC_API_URL is replaced when the app is built and can\'t be assigned or deleted')
})

test('deleting a public variable fails the build', async () => {
  await expect(bundledCode('delete.js', 'production')).rejects.toThrow('process.env.NITRO_PUBLIC_API_URL is replaced when the app is built and can\'t be assigned or deleted')
})
