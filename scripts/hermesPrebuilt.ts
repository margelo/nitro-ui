import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import { run } from '../packages/nitro-ui-cli/src/run'
import { archiveIntegrity, publishedIntegrity } from './releaseRegistry'

export const hermes = resolve(import.meta.dir, '../packages/nitro-hermes')
const manifestSchema = z.object({ name: z.string(), private: z.literal(true) }).passthrough()

export type PrebuiltRecipe = {
  /** The package folder in packages/nitro-hermes/prebuilt. */
  platform: 'apple' | 'android'
  version: string
  /** Paths in Prebuilt/ that a complete build has. */
  libraries: string[]
  /** Builds the libraries into `staged` from the pinned Hermes sources. */
  build: (temporary: string, staged: string) => Promise<void>
}

/** Changes whenever the Hermes pin, one of the inputs in packages/nitro-hermes, or a recipe script changes. */
export async function prebuiltVersion(inputs: string[], scripts: string[]) {
  const pin = execFileSync('git', ['rev-parse', 'HEAD:packages/nitro-hermes/hermes'], { cwd: hermes, encoding: 'utf8' })
  const revision = pin.trim()
  const recipe = createHash('sha256')
  const sorted = inputs.toSorted()
  for (const input of sorted) {
    const text = await readFile(join(hermes, input), 'utf8')
    recipe.update(input)
    recipe.update(text.replaceAll('\r\n', '\n'))
  }
  for (const script of [import.meta.path, ...scripts]) {
    const text = await readFile(script, 'utf8')
    recipe.update(text.replaceAll('\r\n', '\n'))
  }
  const digest = recipe.digest('hex')
  return `0.0.0-g${revision}.b${digest.slice(0, 16)}`
}

async function prepare(recipe: PrebuiltRecipe, name: string, prebuilt: string, temporary: string, published: string | undefined) {
  const { version } = recipe
  const staged = join(temporary, 'Prebuilt')
  await mkdir(staged)
  if (published === undefined) {
    const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: join(hermes, 'hermes'), encoding: 'utf8' })
    if (version.startsWith(`0.0.0-g${revision.trim()}.`) === false) throw new Error('Initialize the pinned Hermes submodule before building the prebuilt libraries.')
    const changes = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: join(hermes, 'hermes'), encoding: 'utf8' })
    if (changes !== '') throw new Error('Commit Hermes source changes and update the submodule pin before building versioned libraries.')
    await recipe.build(temporary, staged)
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

/**
 * Puts the libraries for the recipe's version in the package's Prebuilt/ folder, from npm when that version is
 * published, and packs or publishes the package.
 */
export async function prebuiltLibraries(recipe: PrebuiltRecipe, mode: 'prepare' | 'publish', packDirectory?: string) {
  const { platform, version, libraries } = recipe
  const directory = join(hermes, 'prebuilt', platform)
  const prebuilt = join(directory, 'Prebuilt')
  const marker = Bun.file(join(prebuilt, 'version'))
  const previous = await marker.exists() ? await marker.text() : undefined
  let ready = previous === version
  for (const library of libraries) {
    if (await Bun.file(join(prebuilt, library)).exists() === false) ready = false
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
  const temporary = await mkdtemp(join(tmpdir(), `${name}-`))
  try {
    if (ready === false) await prepare(recipe, name, prebuilt, temporary, published)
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
