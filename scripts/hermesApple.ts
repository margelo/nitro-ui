import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import { run } from '../packages/nitro-ui-cli/src/run'
import { archiveIntegrity, publishedIntegrity } from './releaseRegistry'

const hermes = resolve(import.meta.dir, '../packages/nitro-hermes')
const directory = join(hermes, 'prebuilt/apple')
const prebuilt = join(directory, 'Prebuilt')
const configurations = ['Debug', 'Release'] as const
const sdks = [
  { name: 'iphoneos', destination: 'generic/platform=iOS', architectures: 'arm64' },
  { name: 'iphonesimulator', destination: 'generic/platform=iOS Simulator', architectures: 'arm64 x86_64' },
] as const
const manifestSchema = z.object({ name: z.string(), private: z.literal(true) }).passthrough()

/** Changes whenever the Hermes sources, the manifest that builds them, or this recipe change. */
export async function appleVersion() {
  const pin = execFileSync('git', ['rev-parse', 'HEAD:packages/nitro-hermes/hermes'], { cwd: hermes, encoding: 'utf8' })
  const revision = pin.trim()
  const recipe = createHash('sha256')
  const inputs = ['Package.swift', 'prebuilt/apple/package.json']
  // Package.swift compiles these alongside the Hermes sources.
  const compiled = new Bun.Glob('{Generated,Modules,Debugger}/**')
  for await (const path of compiled.scan({ cwd: hermes })) inputs.push(path)
  inputs.sort()
  for (const input of inputs) {
    const text = await readFile(join(hermes, input), 'utf8')
    recipe.update(input)
    recipe.update(text.replaceAll('\r\n', '\n'))
  }
  const script = await readFile(import.meta.path, 'utf8')
  recipe.update(script.replaceAll('\r\n', '\n'))
  const digest = recipe.digest('hex')
  return `0.0.0-g${revision}.b${digest.slice(0, 16)}`
}

function libraryPath(root: string, sdk: string, configuration: string) {
  return join(root, sdk, `libHermes${configuration}.a`)
}

/** Builds from a linked copy of the package, so Xcode's package state stays out of the source tree. */
async function build(temporary: string, staged: string) {
  const source = await mkdtemp(join(temporary, 'source-'))
  for (const entry of await readdir(hermes)) {
    if (entry === 'Package.swift' || entry.startsWith('.') || entry === 'node_modules' || entry === 'prebuilt' || entry === 'compilers') continue
    await symlink(join(hermes, entry), join(source, entry))
  }
  await copyFile(join(hermes, 'Package.swift'), join(source, 'Package.swift'))
  for (const configuration of configurations) {
    for (const sdk of sdks) {
      const derivedData = join(temporary, `build-${configuration}-${sdk.name}`)
      const settings = ['CODE_SIGNING_ALLOWED=NO', `ARCHS=${sdk.architectures}`, 'ONLY_ACTIVE_ARCH=NO', 'COMPILER_INDEX_STORE_ENABLE=NO']
      const command = ['xcodebuild', '-scheme', 'Hermes', '-configuration', configuration, '-destination', sdk.destination, '-derivedDataPath', derivedData, ...settings, 'build']
      await run(command, source)
      // SwiftPM links each target into one object file. Hermes needs all of them.
      const products = join(derivedData, 'Build/Products', `${configuration}-${sdk.name}`)
      const objects = new Bun.Glob('Hermes*.o')
      const paths: string[] = []
      for await (const path of objects.scan({ cwd: products })) paths.push(join(products, path))
      paths.sort()
      const names = paths.map((path) => path.slice(products.length + 1))
      if (names.includes('Hermes.o') === false || names.includes('HermesJSI.o') === false) throw new Error(`Missing Hermes objects in ${products}.`)
      const library = libraryPath(staged, sdk.name, configuration)
      await mkdir(join(staged, sdk.name), { recursive: true })
      await run(['libtool', '-static', '-no_warning_for_no_symbols', '-o', library, ...paths], source)
      await rm(derivedData, { recursive: true, force: true })
    }
  }
}

async function prepare(version: string, name: string, temporary: string, published: string | undefined) {
  const staged = join(temporary, 'Prebuilt')
  await mkdir(staged)
  if (published === undefined) {
    if (process.platform !== 'darwin') throw new Error('Build the prebuilt Hermes libraries on a Mac with Xcode.')
    const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: join(hermes, 'hermes'), encoding: 'utf8' })
    if (version.startsWith(`0.0.0-g${revision.trim()}.`) === false) throw new Error('Initialize the pinned Hermes submodule before building the prebuilt libraries.')
    const changes = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: join(hermes, 'hermes'), encoding: 'utf8' })
    if (changes !== '') throw new Error('Commit Hermes source changes and update the submodule pin before building versioned libraries.')
    await build(temporary, staged)
  } else {
    const filename = `${name}-${version}.tgz`
    const response = await fetch(`https://registry.npmjs.org/${name}/-/${filename}`)
    if (response.ok === false) throw new Error(`Could not download ${filename}: HTTP ${response.status}.`)
    const archive = join(temporary, filename)
    await Bun.write(archive, response)
    const integrity = await archiveIntegrity(archive)
    if (integrity !== published) throw new Error(`Invalid npm archive for ${name}@${version}.`)
    await run(['tar', '-xzf', filename, '--strip-components=2', '-C', 'Prebuilt', 'package/Prebuilt'], temporary)
  }
  await rm(prebuilt, { recursive: true, force: true })
  await run(['cp', '-R', staged, prebuilt], temporary)
  await writeFile(join(prebuilt, 'version'), version)
}

export async function appleLibraries(version: string, mode: 'prepare' | 'publish', packDirectory?: string) {
  const marker = Bun.file(join(prebuilt, 'version'))
  const previous = await marker.exists() ? await marker.text() : undefined
  let ready = previous === version
  for (const configuration of configurations) {
    for (const sdk of sdks) {
      if (await Bun.file(libraryPath(prebuilt, sdk.name, configuration)).exists() === false) ready = false
    }
  }
  if (ready && mode === 'prepare' && packDirectory === undefined) return
  const contents: unknown = await Bun.file(join(directory, 'package.json')).json()
  const { private: privateWorkspace, ...manifest } = manifestSchema.parse(contents)
  const name = manifest.name
  const published = await publishedIntegrity(name, version)
  if (mode === 'publish' && published !== undefined) {
    console.log(`Already published ${name}@${version}`)
    return
  }
  const temporary = await mkdtemp(join(tmpdir(), 'nitro-hermes-apple-'))
  try {
    if (ready === false) await prepare(version, name, temporary, published)
    if (mode === 'prepare' && packDirectory === undefined) return
    const pkg = join(temporary, 'package')
    await mkdir(pkg)
    await run(['cp', '-R', prebuilt, join(pkg, 'Prebuilt')], temporary)
    await rm(join(pkg, 'Prebuilt/version'))
    await copyFile(join(hermes, 'hermes/LICENSE'), join(pkg, 'LICENSE'))
    const serialized = JSON.stringify({ ...manifest, version: version }, undefined, 2)
    await writeFile(join(pkg, 'package.json'), serialized)
    if (packDirectory !== undefined) {
      await mkdir(packDirectory, { recursive: true })
      await run(['npm', 'pack', '--pack-destination', packDirectory, '--ignore-scripts'], pkg)
    }
    if (mode === 'publish') await run(['npm', 'publish', '--tag', 'latest', '--access', 'public', '--registry=https://registry.npmjs.org', '--ignore-scripts'], pkg)
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { publish: { type: 'boolean', default: false }, pack: { type: 'string' } } })
  const version = await appleVersion()
  const destination = values.pack === undefined ? undefined : resolve(values.pack)
  if (values.publish) await appleLibraries(version, 'publish')
  else await appleLibraries(version, 'prepare', destination)
}
