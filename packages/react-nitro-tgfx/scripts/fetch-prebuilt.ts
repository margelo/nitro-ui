import { existsSync } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

/**
 * tgfx is built from a private fork, so this package links the static libraries
 * and headers that react-native-tgfx publishes for the same sources.
 */
const version = '0.3.0'
const archive = `https://registry.npmjs.org/react-native-tgfx/-/react-native-tgfx-${version}.tgz`
const integrity = 'sha512-vx6SPkKT1GqPWMrSyADN04tWx0Sgp2nMwD5PTXg8ZLMY4rTDUGoEURpa27VVUSV+qdoyBEecwwQgTpHpOkUx3g=='
const paths = [
  'ios/libs/libtgfx.xcframework',
  'android/libs/arm64-v8a',
  'android/libs/x86_64',
  'android/libs-vulkan/arm64-v8a',
  'android/libs-vulkan/x86_64',
  'cpp/third_party/tgfx/include',
  'cpp/third_party/tgfx/LICENSE.txt',
]

async function run(command: string[]): Promise<void> {
  const child = Bun.spawn(command, { stdout: 'inherit', stderr: 'inherit' })
  const code = await child.exited
  if (code !== 0) throw new Error(`${command[0]} exited with status ${code}`)
}

const directory = resolve(import.meta.dir, '..')
const stamp = join(directory, 'cpp/third_party/tgfx/prebuilt.txt')
const stampFile = Bun.file(stamp)
const hasStamp = await stampFile.exists()
const current = hasStamp ? await stampFile.text() : undefined
const complete = paths.every((path) => existsSync(join(directory, path)))
if (current === integrity && complete) {
  console.log(`tgfx prebuilts from react-native-tgfx ${version} are already in place`)
  process.exit(0)
}

const staging = join(directory, 'build/prebuilt')
await rm(staging, { recursive: true, force: true })
await mkdir(staging, { recursive: true })
const tarball = join(staging, 'react-native-tgfx.tgz')
console.log(`Downloading ${archive}`)
const response = await fetch(archive)
if (response.ok === false) throw new Error(`${archive} returned HTTP ${response.status}`)
await Bun.write(tarball, response)
const hasher = new Bun.CryptoHasher('sha512')
for await (const chunk of Bun.file(tarball).stream()) hasher.update(chunk)
const digest = hasher.digest('base64')
if (`sha512-${digest}` !== integrity) throw new Error(`${archive} does not match the pinned checksum.`)

const members = paths.map((path) => `package/${path}`)
await run(['tar', '-xzf', tarball, '-C', staging, '--strip-components', '1', ...members])
for (const path of paths) {
  const destination = join(directory, path)
  const parent = dirname(destination)
  await rm(destination, { recursive: true, force: true })
  await mkdir(parent, { recursive: true })
  const extracted = join(staging, path)
  await rename(extracted, destination)
}
await Bun.write(stamp, integrity)
await rm(staging, { recursive: true, force: true })
console.log(`Extracted tgfx prebuilts from react-native-tgfx ${version} into ${directory}`)
