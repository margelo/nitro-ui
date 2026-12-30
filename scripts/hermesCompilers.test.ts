import { expect, test } from 'bun:test'
import { dirname, join } from 'node:path'
import { z } from 'zod'

const manifestSchema = z.object({ name: z.string(), os: z.array(z.string()), cpu: z.array(z.string()) })
const entry = join(import.meta.dir, '../packages/nitro-hermes/src/index.ts')

// A package manager skips an optional dependency whose os or cpu leaves the host out.
test.each([
  ['darwin', 'arm64', 'nitro-hermes-darwin-arm64'],
  ['darwin', 'x64', 'nitro-hermes-darwin-x64'],
  ['linux', 'x64', 'nitro-hermes-linux-x64'],
  ['win32', 'x64', 'nitro-hermes-windows64'],
  ['win32', 'arm64', 'nitro-hermes-windows64'],
])('%s-%s uses a compiler package that installs on it', async (platform, arch, name) => {
  const script = `
    Object.defineProperties(process, { platform: { value: '${platform}' }, arch: { value: '${arch}' } })
    const { hermesBinDirectory } = await import(${JSON.stringify(entry)})
    console.log(hermesBinDirectory)
  `
  const child = Bun.spawn([process.execPath, '-e', script], { stdout: 'pipe', stderr: 'pipe' })
  const [output, errors, status] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
  if (status !== 0) throw new Error(errors)
  const manifestPath = join(dirname(output.trim()), 'package.json')
  const contents: unknown = await Bun.file(manifestPath).json()
  const manifest = manifestSchema.parse(contents)
  expect(manifest.name).toBe(name)
  expect(manifest.os).toContain(platform)
  expect(manifest.cpu).toContain(arch)
})
