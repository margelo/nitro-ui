import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { packageDirectory } from '../src/packageDirectory'
import { fileDigest, hermesManifest, installedPrebuiltVersion, prebuiltHermesAbis, prebuiltLockSchema, prebuiltVersion, resolvePrebuilt, type PrebuiltEntry, type PrebuiltLock, type PrebuiltSources, type PrebuiltUnit } from '../src/prebuilt'
import { prepareAndroid } from '../src/prepareAndroid'
import { run } from '../src/run'

let directory: string
let server: ReturnType<typeof Bun.serve>
let entry: PrebuiltEntry
let requests: string[]

beforeAll(async () => {
  const temp = tmpdir()
  const prefix = join(temp, 'nitro-ui-prebuilt-')
  directory = await mkdtemp(prefix)
  // A release holds one archive for the unit, with a library in it.
  const contents = join(directory, 'contents/arm64-v8a')
  await mkdir(contents, { recursive: true })
  const library = join(contents, 'libhermesvm.so')
  await writeFile(library, 'library')
  const release = join(directory, 'release/prebuilt-1')
  await mkdir(release, { recursive: true })
  const archive = join(release, 'nitro-ui-hermes-android.tar.gz')
  await run(['tar', '-czf', archive, '-C', join(directory, 'contents'), '.'], directory)
  const size = Bun.file(archive).size
  const sha256 = await fileDigest(archive)
  entry = { version: 'aaaa', tag: 'prebuilt-1', file: 'nitro-ui-hermes-android.tar.gz', sha256: sha256, size: size }
  requests = []
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url)
      requests.push(url.pathname)
      const path = join(directory, 'release', url.pathname)
      const file = Bun.file(path)
      return file.exists().then((exists) => (exists ? new Response(file) : new Response('Not found', { status: 404 })))
    },
  })
})

afterAll(async () => {
  await server.stop(true)
  await rm(directory, { recursive: true, force: true })
})

/** An app that expects `version` of the Android Hermes and keeps its prebuilts in the directory `name`. */
function sources(name: string, lock: PrebuiltLock, version: string | undefined): PrebuiltSources {
  return {
    lock: lock,
    directory: (unit) => join(directory, name, unit),
    version: () => Promise.resolve(version),
    requires: () => Promise.resolve({ 'nitro-core': '1.0.0' }),
    releaseURL: `http://localhost:${server.port}`,
  }
}
const unit: PrebuiltUnit = 'hermes-android'

test('a missing unit that prebuilt.json lists for these sources is downloaded once', async () => {
  const app = sources('download', { units: { 'hermes-android': entry } }, 'aaaa')
  const before = requests.length
  const ready = await resolvePrebuilt([unit], app)
  expect([...ready]).toEqual([unit])
  const installed = app.directory(unit)
  expect(await installedPrebuiltVersion(installed)).toBe('aaaa')
  expect(await prebuiltHermesAbis(installed)).toEqual(['arm64-v8a'])
  const library = join(installed, 'arm64-v8a/libhermesvm.so')
  expect(await readFile(library, 'utf8')).toBe('library')

  const again = await resolvePrebuilt([unit], app)
  expect([...again]).toEqual([unit])
  expect(requests.length).toBe(before + 1)
})

test('sources that differ from the listed version compile, and a matching local build is used', async () => {
  const app = sources('changed', { units: { 'hermes-android': entry } }, 'bbbb')
  const before = requests.length
  expect((await resolvePrebuilt([unit], app)).size).toBe(0)
  expect((await resolvePrebuilt([unit], sources('changed', { units: {} }, undefined))).size).toBe(0)
  expect(requests.length).toBe(before)

  const installed = app.directory(unit)
  await mkdir(installed, { recursive: true })
  const marker = join(installed, 'version')
  await writeFile(marker, 'bbbb\n')
  const ready = await resolvePrebuilt([unit], app)
  expect([...ready]).toEqual([unit])
})

test('an archive that differs from its checksum is not installed', async () => {
  const digest = '0'.repeat(64)
  const app = sources('corrupt', { units: { 'hermes-android': { ...entry, sha256: digest } } }, 'aaaa')
  expect((await resolvePrebuilt([unit], app)).size).toBe(0)
  const installed = app.directory(unit)
  expect(await installedPrebuiltVersion(installed)).toBeUndefined()
})

test('a release without the archive leaves the unit to compile', async () => {
  const app = sources('missing', { units: { 'hermes-android': { ...entry, tag: 'prebuilt-2' } } }, 'aaaa')
  expect((await resolvePrebuilt([unit], app)).size).toBe(0)
})

test('a published SDK takes the version from prebuilt.json and checks the packages it was compiled against', async () => {
  const fits = { ...entry, requires: { 'nitro-core': '1.0.0' } }
  const sealed = sources('sealed', { sealed: true, units: { 'hermes-android': fits } }, undefined)
  const ready = await resolvePrebuilt([unit], sealed)
  expect([...ready]).toEqual([unit])

  const other = { ...entry, requires: { 'nitro-core': '2.0.0' } }
  const mismatched = sources('sealed', { sealed: true, units: { 'hermes-android': other } }, undefined)
  expect((await resolvePrebuilt([unit], mismatched)).size).toBe(0)
})

const git = ['git', '-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false']

/** A Git repository laid out like this one, with one file for each kind of input. Returns its CLI package. */
async function checkout(name: string): Promise<{ repository: string; cli: string }> {
  // Git reports the repository by its real path, and the temporary directory is a link on macOS.
  const temporary = await realpath(directory)
  const repository = join(temporary, name)
  const cli = join(repository, 'packages/nitro-ui-cli')
  const hermes = join(repository, 'packages/nitro-hermes')
  const core = join(repository, 'packages/nitro-ui-core')
  const nitro = join(cli, 'node_modules/nitro-core')
  for (const path of [join(hermes, 'Modules'), join(core, 'src'), nitro, join(repository, 'scripts')]) await mkdir(path, { recursive: true })
  await writeFile(join(repository, '.gitignore'), 'node_modules/\n')
  await writeFile(join(cli, 'package.json'), '{ "name": "nitro-ui-cli" }\n')
  await writeFile(join(hermes, 'package.json'), '{ "name": "nitro-hermes" }\n')
  await writeFile(join(hermes, 'Package.swift'), '// swift-tools-version: 6.4\n')
  await writeFile(join(core, 'Renderer.cpp'), 'int renderer;\n')
  await writeFile(join(core, 'src/index.ts'), 'export {}\n')
  await writeFile(join(repository, 'scripts/prebuildAndroid.ts'), 'export {}\n')
  await writeFile(join(nitro, 'package.json'), '{ "name": "nitro-core", "version": "1.0.0" }\n')
  await symlink(hermes, join(cli, 'node_modules/nitro-hermes'), 'dir')
  await run([...git, 'init', '--quiet'], repository)
  await run([...git, 'add', '.'], repository)
  await run([...git, 'commit', '--quiet', '--message', 'Sources'], repository)
  return { repository: repository, cli: cli }
}

test('a change to an input gives the unit a new version, and committing the change keeps it', async () => {
  const { repository, cli } = await checkout('changes')
  const committed = await prebuiltVersion('hermes-apple', cli)
  expect(committed).toMatch(/^[0-9a-f]{16}$/)

  const manifest = join(repository, 'packages/nitro-hermes/Package.swift')
  await writeFile(manifest, '// swift-tools-version: 6.4\n// Changed\n')
  const changed = await prebuiltVersion('hermes-apple', cli)
  expect(changed).not.toBe(committed)
  const header = join(repository, 'packages/nitro-hermes/Modules/New.h')
  await writeFile(header, '// New\n')
  const added = await prebuiltVersion('hermes-apple', cli)
  expect(added).not.toBe(changed)

  // A prebuilt built before the commit still fits after it.
  await run([...git, 'add', '.'], repository)
  await run([...git, 'commit', '--quiet', '--message', 'Changes'], repository)
  expect(await prebuiltVersion('hermes-apple', cli)).toBe(added)

  // A file the unit is not built from does not count.
  await writeFile(join(repository, 'packages/nitro-hermes/README.md'), 'Notes\n')
  expect(await prebuiltVersion('hermes-apple', cli)).toBe(added)

  await rm(header)
  expect(await prebuiltVersion('hermes-apple', cli)).toBe(changed)
})

test('the Android libraries follow native sources, their build script and nitro-core, and not TypeScript', async () => {
  const { repository, cli } = await checkout('libraries')
  const committed = await prebuiltVersion('libraries-android', cli)
  expect(committed).toMatch(/^[0-9a-f]{16}$/)

  await writeFile(join(repository, 'packages/nitro-ui-core/src/index.ts'), 'export const changed = true\n')
  expect(await prebuiltVersion('libraries-android', cli)).toBe(committed)

  await writeFile(join(repository, 'packages/nitro-ui-core/Renderer.cpp'), 'int changed;\n')
  const native = await prebuiltVersion('libraries-android', cli)
  expect(native).not.toBe(committed)

  await writeFile(join(repository, 'scripts/prebuildAndroid.ts'), 'export const changed = true\n')
  const script = await prebuiltVersion('libraries-android', cli)
  expect(script).not.toBe(native)

  await writeFile(join(cli, 'node_modules/nitro-core/package.json'), '{ "name": "nitro-core", "version": "2.0.0" }\n')
  expect(await prebuiltVersion('libraries-android', cli)).not.toBe(script)
})

test('an installed SDK has no version, also inside an app that uses Git', async () => {
  const app = join(directory, 'app')
  const cli = join(app, 'node_modules/nitro-ui-cli')
  const hermes = join(app, 'node_modules/nitro-hermes')
  await mkdir(cli, { recursive: true })
  await mkdir(hermes, { recursive: true })
  await writeFile(join(cli, 'package.json'), '{ "name": "nitro-ui-cli" }\n')
  await writeFile(join(hermes, 'package.json'), '{ "name": "nitro-hermes" }\n')
  await writeFile(join(hermes, 'Package.swift'), '// swift-tools-version: 6.4\n')
  expect(await prebuiltVersion('hermes-apple', cli)).toBeUndefined()
  await run([...git, 'init', '--quiet'], app)
  expect(await prebuiltVersion('hermes-apple', cli)).toBeUndefined()
})

test('the version of a unit follows its sources in this checkout', async () => {
  const cli = resolve(import.meta.dir, '..')
  const version = await prebuiltVersion('hermes-apple', cli)
  expect(version).toMatch(/^[0-9a-f]{16}$/)
  expect(await prebuiltVersion('hermes-apple', cli)).toBe(version)
  expect(await prebuiltVersion('libraries-android', cli)).not.toBe(version)
})

test('the checked-in prebuilt.json is valid', async () => {
  const path = resolve(import.meta.dir, '../prebuilt.json')
  const contents: unknown = await Bun.file(path).json()
  const lock = prebuiltLockSchema.parse(contents)
  expect(lock.sealed).toBeUndefined()
})

test('an app manifest links the prebuilt Hermes only when asked to', async () => {
  const path = resolve(import.meta.dir, '../../nitro-hermes/Package.swift')
  const manifest = await readFile(path, 'utf8')
  expect(hermesManifest(manifest, false)).toBe(manifest)
  const prebuilt = hermesManifest(manifest, true)
  expect(prebuilt).toContain('let usesPrebuilt = true')
  expect(prebuilt).not.toContain('NITRO_HERMES_PREBUILT')
})

test('a manifest without the switch is rejected', () => {
  expect(() => hermesManifest('let package = Package(name: "NitroUIHermes")', true)).toThrow('usesPrebuilt')
})

test('Android uses the prebuilt Hermes for the ABIs that have libhermesvm.so', async () => {
  const unitDirectory = join(directory, 'abis')
  expect(await prebuiltHermesAbis(unitDirectory)).toEqual([])
  const arm = join(unitDirectory, 'arm64-v8a')
  const intel = join(unitDirectory, 'x86_64')
  await mkdir(arm, { recursive: true })
  await mkdir(intel, { recursive: true })
  const library = join(arm, 'libhermesvm.so')
  await writeFile(library, '')
  expect(await prebuiltHermesAbis(unitDirectory)).toEqual(['arm64-v8a'])
})

test('Android links the prebuilt layout provider only with the prebuilt libraries, and only the SDK\'s default one', async () => {
  const framework = resolve(import.meta.dir, '..')
  const defaultProvider = packageDirectory('nitro-ui-layout-starlight', framework)
  /** What `prepare` tells CMake for an app with this layout provider and these prebuilt units. */
  async function configuration(name: string, layoutProvider: string, units: PrebuiltUnit[]): Promise<string> {
    const root = join(directory, name)
    const android = join(root, 'android')
    const prebuilt = new Set(units)
    await prepareAndroid(root, framework, [], layoutProvider, undefined, android, false, prebuilt)
    const path = join(root, '.nitro/android/config.cmake')
    return readFile(path, 'utf8')
  }
  const linked = await configuration('provider-linked', defaultProvider, ['libraries-android'])
  expect(linked).not.toContain('set(NITRO_UI_PREBUILT_LIBRARIES "")')
  expect(linked).toContain('set(NITRO_UI_PREBUILT_LAYOUT_PROVIDER ON)')
  const compiled = await configuration('provider-compiled', defaultProvider, [])
  expect(compiled).toContain('set(NITRO_UI_PREBUILT_LIBRARIES "")')
  expect(compiled).toContain('set(NITRO_UI_PREBUILT_LAYOUT_PROVIDER OFF)')
  const ownProvider = join(directory, 'own-provider')
  const own = await configuration('provider-own', ownProvider, ['libraries-android'])
  expect(own).not.toContain('set(NITRO_UI_PREBUILT_LIBRARIES "")')
  expect(own).toContain('set(NITRO_UI_PREBUILT_LAYOUT_PROVIDER OFF)')
})
