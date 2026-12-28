import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstat, mkdir, mkdtemp, readdir, readFile, readlink, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'
import { isMissingFile } from './files'
import { packageDirectory } from './packageDirectory'
import { run } from './run'

const execute = promisify(execFile)

/** The parts of the SDK that an app can link prebuilt, so its build skips their sources. */
export const prebuiltUnits = ['hermes-apple', 'hermes-android', 'libraries-android'] as const
export type PrebuiltUnit = typeof prebuiltUnits[number]

const releaseName = z.string().regex(/^[A-Za-z0-9._-]+$/)
const entrySchema = z.object({
  /** The version of the inputs the archive was built from. */
  version: z.string(),
  /** The GitHub release that holds the archive. */
  tag: releaseName,
  file: releaseName,
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  size: z.number().int().positive(),
  /** Packages outside this repository whose installed version must match for the archive to fit. */
  requires: z.record(z.string(), z.string()).optional(),
})
export type PrebuiltEntry = z.infer<typeof entrySchema>
export const prebuiltLockSchema = z.object({
  /** A published SDK names the prebuilts made from its own sources. A checkout compares each with its sources. */
  sealed: z.boolean().optional(),
  units: z.partialRecord(z.enum(prebuiltUnits), entrySchema),
})
export type PrebuiltLock = z.infer<typeof prebuiltLockSchema>

type Location = { package: string; directory: string; name: string }
const locations: Record<PrebuiltUnit, Location> = {
  'hermes-apple': { package: 'nitro-hermes', directory: 'Prebuilt/apple', name: 'Hermes for Apple platforms' },
  'hermes-android': { package: 'nitro-hermes', directory: 'Prebuilt/android', name: 'Hermes for Android' },
  'libraries-android': { package: 'nitro-ui-runtime', directory: 'Prebuilt/android', name: 'NitroUI libraries for Android' },
}

// Paths from the repository root. A change to any file under them gives the unit a new version.
const frameworkPackages = ['nitro-ui-core', 'nitro-ui-dev', 'nitro-networking', 'nitro-ui-renderer', 'nitro-ui-navigation', 'nitro-ui-layout', 'nitro-ui-layout-starlight', 'nitro-ui-runtime']
const hermesAndroidBuild = ['scripts/prebuildAndroid.ts', 'packages/nitro-ui-runtime/android/cmake/Hermes.cmake', 'packages/nitro-ui-runtime/android/cmake/ImportHostCompilers.cmake', 'packages/nitro-ui-runtime/android/build.gradle.kts']
const inputs: Record<PrebuiltUnit, string[]> = {
  'hermes-apple': ['packages/nitro-hermes/hermes', 'packages/nitro-hermes/Package.swift', 'packages/nitro-hermes/Generated', 'packages/nitro-hermes/Modules', 'packages/nitro-hermes/Prebuilt', 'packages/nitro-hermes/scripts/prebuild-apple.ts'],
  'hermes-android': ['packages/nitro-hermes/hermes', ...hermesAndroidBuild],
  'libraries-android': ['packages/nitro-hermes/hermes', 'scripts/prebuildAndroid.ts', ...frameworkPackages.map((name) => `packages/${name}`)],
}
// Sources that the Android native build never reads, so a change to one keeps the libraries' version.
const otherSources = ['ts', 'tsx', 'md', 'swift', 'kt', 'java']
const required: Record<PrebuiltUnit, string[]> = { 'hermes-apple': [], 'hermes-android': [], 'libraries-android': ['nitro-core'] }

const releases = 'https://github.com/margelo/nitro-ui/releases/download'
const downloadTimeout = 300_000

export function prebuiltDirectory(unit: PrebuiltUnit, frameworkDirectory: string): string {
  const location = locations[unit]
  const source = packageDirectory(location.package, frameworkDirectory)
  return join(source, location.directory)
}

/** The file name a unit's archive has in a GitHub release. */
export function prebuiltArchiveName(unit: PrebuiltUnit): string {
  return `nitro-ui-${unit}.tar.gz`
}

async function git(directory: string, args: string[]): Promise<string | undefined> {
  try {
    const { stdout } = await execute('git', args, { cwd: directory, maxBuffer: 64 * 1024 * 1024 })
    return stdout
  } catch {
    // No Git, or sources that came from npm. Their versions come from a sealed prebuilt.json.
    return undefined
  }
}

const versionSchema = z.object({ version: z.string() })

/** The installed version of each package a unit's archive must match, such as nitro-core for the libraries. */
export async function requiredVersions(unit: PrebuiltUnit, frameworkDirectory: string): Promise<Record<string, string>> {
  const versions: Record<string, string> = {}
  for (const name of required[unit]) {
    const directory = packageDirectory(name, frameworkDirectory)
    const path = join(directory, 'package.json')
    const contents: unknown = await Bun.file(path).json()
    const manifest = versionSchema.parse(contents)
    versions[name] = manifest.version
  }
  return versions
}

/**
 * The version of a unit's inputs in a checkout of this repository. It covers the files Git tracks under them and the
 * ones that are changed or new, each by its Git blob, so committing the working tree as it is keeps the version.
 * It is undefined outside a checkout, and when the Hermes submodule has changes.
 */
export async function prebuiltVersion(unit: PrebuiltUnit, frameworkDirectory: string): Promise<string | undefined> {
  const output = await git(frameworkDirectory, ['rev-parse', '--show-toplevel'])
  if (output === undefined) return undefined
  const root = output.trim()
  const hermes = packageDirectory('nitro-hermes', frameworkDirectory)
  const expected = join(root, 'packages/nitro-hermes')
  if (resolve(hermes) !== resolve(expected)) return undefined
  // Only inside the packages: the script that builds the unit is TypeScript and counts.
  const excluded = unit === 'libraries-android' ? otherSources.map((extension) => `:(exclude)packages/*.${extension}`) : []
  const paths = [...inputs[unit], ...excluded]
  const tracked = await git(root, ['ls-files', '-s', '-z', '--full-name', '--', ...paths])
  if (tracked === undefined) return undefined
  const changes = await git(root, ['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', '--', ...paths])
  if (changes === undefined) return undefined
  // Each tracked file as `<mode> <blob> <stage>`, by path.
  const files = new Map<string, string>()
  for (const line of tracked.split('\0')) {
    const separator = line.indexOf('\t')
    if (separator === -1) continue
    const path = line.slice(separator + 1)
    const entry = line.slice(0, separator)
    files.set(path, entry)
  }
  for (const change of changes.split('\0')) {
    if (change === '') continue
    const path = change.slice(3)
    const absolute = join(root, path)
    let information
    try {
      information = await lstat(absolute)
    } catch (error) {
      if (isMissingFile(error) === false) throw error
      files.delete(path)
      continue
    }
    // Git reports a submodule with changes as one path. Its files are not listed, so they have no version.
    if (information.isDirectory()) return undefined
    let contents: Buffer
    let mode: string
    if (information.isSymbolicLink()) {
      const target = await readlink(absolute)
      contents = Buffer.from(target)
      mode = '120000'
    } else {
      contents = await readFile(absolute)
      mode = (information.mode & 0o111) === 0 ? '100644' : '100755'
    }
    const blob = createHash('sha1')
    blob.update(`blob ${contents.length}\0`)
    blob.update(contents)
    files.set(path, `${mode} ${blob.digest('hex')} 0`)
  }
  if (files.size === 0) return undefined
  const hash = createHash('sha256')
  const sorted = [...files].sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
  for (const [path, entry] of sorted) hash.update(`${entry}\t${path}\0`)
  const packages = await requiredVersions(unit, frameworkDirectory)
  for (const [name, version] of Object.entries(packages)) hash.update(`${name}\0${version}\0`)
  const digest = hash.digest('hex')
  return digest.slice(0, 16)
}

/** The version of the unit in `directory`, which whoever built or downloaded it wrote beside its files. */
export async function installedPrebuiltVersion(directory: string): Promise<string | undefined> {
  const path = join(directory, 'version')
  try {
    const contents = await readFile(path, 'utf8')
    return contents.trim()
  } catch (error) {
    if (isMissingFile(error)) return undefined
    throw error
  }
}

export async function fileDigest(path: string): Promise<string> {
  const hash = createHash('sha256')
  const stream = Bun.file(path).stream()
  for await (const chunk of stream) hash.update(chunk)
  return hash.digest('hex')
}

/** Downloads a unit's archive from its release, checks it against prebuilt.json, and puts its files in `directory`. */
async function download(entry: PrebuiltEntry, directory: string, releaseURL: string): Promise<void> {
  const parent = dirname(directory)
  await mkdir(parent, { recursive: true })
  const prefix = join(parent, '.download-')
  const temporary = await mkdtemp(prefix)
  try {
    const signal = AbortSignal.timeout(downloadTimeout)
    const response = await fetch(`${releaseURL}/${entry.tag}/${entry.file}`, { signal: signal })
    if (response.ok === false) throw new Error(`HTTP ${response.status}`)
    const archive = join(temporary, entry.file)
    await Bun.write(archive, response)
    const digest = await fileDigest(archive)
    if (digest !== entry.sha256) throw new Error('its SHA-256 differs from the one in prebuilt.json')
    const contents = join(temporary, 'contents')
    await mkdir(contents)
    // Relative paths, because GNU tar on Windows reads `C:` in a path as a remote host.
    await run(['tar', '-xzf', entry.file, '-C', 'contents'], temporary)
    const marker = join(contents, 'version')
    await writeFile(marker, `${entry.version}\n`)
    // The unit appears complete or not at all, so an interrupted download leaves the previous state.
    await rm(directory, { recursive: true, force: true })
    await rename(contents, directory)
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
}

export type PrebuiltSources = {
  lock: PrebuiltLock
  directory: (unit: PrebuiltUnit) => string
  /** The version of the unit's inputs in a checkout. A sealed lock does not ask for it. */
  version: (unit: PrebuiltUnit) => Promise<string | undefined>
  requires: (unit: PrebuiltUnit) => Promise<Record<string, string>>
  releaseURL: string
}

/**
 * Returns the units among `units` that are in place and match the sources, after downloading the ones that
 * prebuilt.json lists and that are missing. The build compiles every other unit from source.
 */
export async function resolvePrebuilt(units: readonly PrebuiltUnit[], sources: PrebuiltSources): Promise<Set<PrebuiltUnit>> {
  const ready = new Set<PrebuiltUnit>()
  const sealed = sources.lock.sealed === true
  // Each version reads Git's index and status, so a checkout asks for them together.
  const versions = sealed ? [] : await Promise.all(units.map((unit) => sources.version(unit)))
  for (const [index, unit] of units.entries()) {
    const entry = sources.lock.units[unit]
    let expected: string | undefined
    if (sealed) {
      if (entry === undefined) continue
      // A sealed entry stands for the SDK's own sources. An app can still install another version of a package
      // those were compiled against.
      const installedPackages = await sources.requires(unit)
      const requirements = Object.entries(entry.requires ?? {})
      if (requirements.some(([name, version]) => installedPackages[name] !== version)) continue
      expected = entry.version
    } else {
      expected = versions[index]
    }
    if (expected === undefined) continue
    const directory = sources.directory(unit)
    const installed = await installedPrebuiltVersion(directory)
    if (installed === expected) {
      ready.add(unit)
      continue
    }
    if (entry === undefined || entry.version !== expected) continue
    const name = locations[unit].name
    const megabytes = (entry.size / 1_000_000).toFixed(1)
    console.log(`Downloading the prebuilt ${name} (${megabytes} MB).`)
    try {
      await download(entry, directory, sources.releaseURL)
      ready.add(unit)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const reason = message.replace(/[.?!]+$/, '')
      console.warn(`Could not download the prebuilt ${name}: ${reason}. This build compiles it from source.`)
    }
  }
  return ready
}

/** The prebuilt units an app's native projects can link. `NITRO_UI_PREBUILT=0` compiles everything from source. */
export async function appPrebuilt(frameworkDirectory: string, units: readonly PrebuiltUnit[]): Promise<Set<PrebuiltUnit>> {
  if (process.env.NITRO_UI_PREBUILT === '0') return new Set()
  const path = join(frameworkDirectory, 'prebuilt.json')
  const contents: unknown = await Bun.file(path).json()
  const lock = prebuiltLockSchema.parse(contents)
  return resolvePrebuilt(units, {
    lock: lock,
    directory: (unit) => prebuiltDirectory(unit, frameworkDirectory),
    version: (unit) => prebuiltVersion(unit, frameworkDirectory),
    requires: (unit) => requiredVersions(unit, frameworkDirectory),
    // A mirror serves the same `<tag>/<file>` paths as the GitHub releases.
    releaseURL: process.env.NITRO_UI_PREBUILT_URL ?? releases,
  })
}

/** The line of nitro-hermes/Package.swift that compiles the Hermes sources unless a build asks for the prebuilt. */
const manifestSwitch = 'let usesPrebuilt = ProcessInfo.processInfo.environment["NITRO_HERMES_PREBUILT"] == "1"'

/**
 * Returns the Hermes manifest for an app, which links the prebuilt XCFramework when `prebuilt` is true.
 * The choice is part of the manifest text because SwiftPM reuses a manifest's evaluation until its text changes.
 */
export function hermesManifest(manifest: string, prebuilt: boolean): string {
  if (manifest.includes(manifestSwitch) === false) throw new Error('nitro-hermes/Package.swift no longer declares usesPrebuilt.')
  if (prebuilt === false) return manifest
  return manifest.replace(manifestSwitch, 'let usesPrebuilt = true')
}

/** The Android ABIs that the Hermes unit in `directory` holds libraries for. */
export async function prebuiltHermesAbis(directory: string): Promise<string[]> {
  let entries: string[]
  try {
    entries = await readdir(directory)
  } catch (error) {
    if (isMissingFile(error)) return []
    throw error
  }
  const abis: string[] = []
  for (const entry of entries) {
    const path = join(directory, entry, 'libhermesvm.so')
    const library = Bun.file(path)
    if (await library.exists()) abis.push(entry)
  }
  return abis.sort()
}
