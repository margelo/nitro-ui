import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import { fileDigest, installedPrebuiltVersion, prebuiltArchiveName, prebuiltDirectory, prebuiltLockSchema, prebuiltUnits, prebuiltVersion, requiredVersions, type PrebuiltLock, type PrebuiltUnit } from '../packages/nitro-ui-cli/src/prebuilt'
import { run } from '../packages/nitro-ui-cli/src/run'

const root = resolve(import.meta.dir, '..')
const cli = join(root, 'packages/nitro-ui-cli')
const lockPath = join(cli, 'prebuilt.json')
const repository = 'margelo/nitro-ui'
// A packed unit, before a release gives it a tag.
const packedSchema = z.object({
  version: z.string(),
  file: z.string(),
  sha256: z.string(),
  size: z.number(),
  requires: z.record(z.string(), z.string()).optional(),
})
type Packed = z.infer<typeof packedSchema>

async function readLock(): Promise<PrebuiltLock> {
  const contents: unknown = await Bun.file(lockPath).json()
  return prebuiltLockSchema.parse(contents)
}

async function writeLock(lock: PrebuiltLock): Promise<void> {
  const serialized = JSON.stringify(lock, undefined, 2)
  await writeFile(lockPath, `${serialized}\n`)
}

/** Archives the units that a prebuild script built here from the current sources. */
async function pack(directory: string): Promise<void> {
  await mkdir(directory, { recursive: true })
  for (const unit of prebuiltUnits) {
    const source = prebuiltDirectory(unit, cli)
    const installed = await installedPrebuiltVersion(source)
    if (installed === undefined) {
      console.log(`Skipping ${unit}, which is not built here.`)
      continue
    }
    const version = await prebuiltVersion(unit, cli)
    if (installed !== version) throw new Error(`${unit} in ${source} was built from other sources. Build it again.`)
    const file = prebuiltArchiveName(unit)
    const archive = join(directory, file)
    // The version marker stays out: whoever installs the archive writes it once the contents are checked.
    const entries = await readdir(source)
    const members = entries.filter((entry) => entry !== 'version')
    // macOS tar would otherwise add a `._` file for each file's extended attributes.
    const tar = Bun.spawn(['tar', '-czf', archive, '--no-xattrs', '-C', source, ...members], { cwd: root, env: { ...process.env, COPYFILE_DISABLE: '1' }, stdin: 'inherit', stdout: 'inherit', stderr: 'inherit' })
    const status = await tar.exited
    if (status !== 0) throw new Error(`tar exited with status ${status}`)
    const sha256 = await fileDigest(archive)
    const size = Bun.file(archive).size
    const requires = await requiredVersions(unit, cli)
    const packed: Packed = { version: version, file: file, sha256: sha256, size: size, requires: requires }
    const serialized = JSON.stringify(packed, undefined, 2)
    const path = join(directory, `${unit}.json`)
    await writeFile(path, `${serialized}\n`)
    const megabytes = (size / 1_000_000).toFixed(1)
    console.log(`Packed ${unit} ${version} (${megabytes} MB)`)
  }
}

/** The packed units in `directory` that prebuilt.json does not list at their version yet. */
async function unpublished(directory: string, lock: PrebuiltLock): Promise<Map<PrebuiltUnit, Packed>> {
  const units = new Map<PrebuiltUnit, Packed>()
  for (const unit of prebuiltUnits) {
    const path = join(directory, `${unit}.json`)
    const file = Bun.file(path)
    if (await file.exists() === false) continue
    const contents: unknown = await file.json()
    const packed = packedSchema.parse(contents)
    // A published archive stays as it is. Another build of the same sources has other bytes.
    if (lock.units[unit]?.version === packed.version) continue
    units.set(unit, packed)
  }
  return units
}

/** Lists `units` in prebuilt.json as assets of the release `tag`. */
function lockUnits(lock: PrebuiltLock, units: Map<PrebuiltUnit, Packed>, tag: string): PrebuiltLock {
  const entries = { ...lock.units }
  for (const [unit, packed] of units) {
    const requires = packed.requires !== undefined && Object.keys(packed.requires).length > 0 ? packed.requires : undefined
    entries[unit] = { version: packed.version, tag: tag, file: packed.file, sha256: packed.sha256, size: packed.size, requires: requires }
  }
  return { units: entries }
}

/** One release holds the units that changed together, so its tag comes from their versions. */
function releaseTag(units: Map<PrebuiltUnit, Packed>): string {
  const hash = createHash('sha256')
  for (const [unit, packed] of units) hash.update(`${unit}\0${packed.version}\0`)
  const digest = hash.digest('hex')
  return `prebuilt-${digest.slice(0, 12)}`
}

async function publish(directory: string): Promise<void> {
  const changes = execFileSync('git', ['status', '--porcelain', '--ignore-submodules=none'], { cwd: root, encoding: 'utf8' })
  if (changes !== '') throw new Error('Publish prebuilts from a clean checkout, so each archive matches a commit.')
  const lock = await readLock()
  const units = await unpublished(directory, lock)
  if (units.size === 0) {
    console.log('prebuilt.json already lists every packed unit at its version.')
    return
  }
  const tag = releaseTag(units)
  const output = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' })
  const commit = output.trim()
  const updated = lockUnits({ units: {} }, units, tag)
  const prefix = join(tmpdir(), 'nitro-ui-prebuilt-')
  const temporary = await mkdtemp(prefix)
  try {
    // The release carries its own entries, which `--adopt` copies into prebuilt.json.
    const entries = join(temporary, 'prebuilt.json')
    const serialized = JSON.stringify(updated, undefined, 2)
    await writeFile(entries, `${serialized}\n`)
    const lines = Array.from(units, ([unit, packed]) => `- \`${unit}\` ${packed.version}`)
    const list = lines.join('\n')
    const notes = `Prebuilt native code that \`nitro-ui prepare\` downloads, built from ${commit}.\n\n${list}\n`
    const notesPath = join(temporary, 'notes.md')
    await writeFile(notesPath, notes)
    const archives = Array.from(units.values(), (packed) => join(directory, packed.file))
    // `--latest=false` keeps the newest SDK version as the repository's latest release.
    await run(['gh', 'release', 'create', tag, '--repo', repository, '--target', commit, '--latest=false', '--title', tag, '--notes-file', notesPath, ...archives, entries], root)
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
  console.log(`Published ${tag}. Run bun scripts/prebuilt.ts --adopt ${tag} and commit prebuilt.json.`)
}

/** Copies the entries of a published release into prebuilt.json. */
async function adopt(tag: string): Promise<void> {
  const prefix = join(tmpdir(), 'nitro-ui-prebuilt-')
  const temporary = await mkdtemp(prefix)
  try {
    await run(['gh', 'release', 'download', tag, '--repo', repository, '--pattern', 'prebuilt.json', '--dir', temporary], root)
    const path = join(temporary, 'prebuilt.json')
    const contents: unknown = await Bun.file(path).json()
    const released = prebuiltLockSchema.parse(contents)
    const lock = await readLock()
    await writeLock({ units: { ...lock.units, ...released.units } })
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
}

const { values } = parseArgs({
  options: {
    pack: { type: 'string' },
    publish: { type: 'string' },
    adopt: { type: 'string' },
    // Lists the packed units under a tag without a release, to serve them from a mirror or a local directory.
    lock: { type: 'string' },
    tag: { type: 'string' },
  },
})
if (values.pack !== undefined) {
  const directory = resolve(values.pack)
  await pack(directory)
} else if (values.publish !== undefined) {
  const directory = resolve(values.publish)
  await publish(directory)
} else if (values.adopt !== undefined) {
  await adopt(values.adopt)
} else if (values.lock !== undefined) {
  const directory = resolve(values.lock)
  const lock = await readLock()
  const units = await unpublished(directory, lock)
  const tag = values.tag ?? releaseTag(units)
  const updated = lockUnits(lock, units, tag)
  await writeLock(updated)
  console.log(`Listed ${units.size} units under ${tag} in ${lockPath}`)
} else {
  throw new Error('Use --pack <directory>, --publish <directory>, --adopt <tag> or --lock <directory>.')
}
