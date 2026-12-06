import { afterEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { build } from 'rolldown'
import type { BundleMode } from '../src/bundle'
import { inlinePublicEnv, readPublicEnv } from '../src/publicEnv'

const root = resolve(import.meta.dir, 'fixtures/publicEnv')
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

test('values Bun loaded from .env.development don\'t leak into production builds', async () => {
  // Bun puts `.env` and `.env.development` into `process.env` when it starts in the app folder.
  for (const name of ['.env', '.env.development']) Object.assign(process.env, parseEnv(readFileSync(resolve(root, name), 'utf8')))
  const code = await bundledCode('app.js', 'production')
  expect(code).toContain('"https://prod.example.com"')
  expect(code).toContain('"from-env"')
  expect(code).not.toContain('dev.example.com')
  expect(code).not.toContain('from-development')
})

test('unset variables become undefined even where a local is named undefined', async () => {
  const code = await bundledCode('app.js', 'production')
  expect(code).toContain('return process.env.NITRO_PUBLIC_API_URL')
  expect(code).not.toContain('NITRO_PUBLIC_MISSING')
  const hidden = new Function(`${code.replace('console.log(shadowed, hidden)', 'return hidden')}`)() as () => unknown
  expect(hidden()).toBeUndefined()
})

test('assigning a public variable fails the build', async () => {
  await expect(bundledCode('assign.js', 'production')).rejects.toThrow('process.env.NITRO_PUBLIC_API_URL is replaced when the app is built and can\'t be assigned')
})
