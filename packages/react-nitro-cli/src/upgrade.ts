import { join, resolve } from 'node:path'
import { z } from 'zod'
import manifest from '../package.json'
import nativeProject from '../native-project.json'
import { isMissingFile, writeChanged } from './files'

const baselineSchema = z.object({ version: z.number().int().nonnegative(), sdkVersion: z.string() })

export async function upgradeStatus(root: string) {
  const baselinePath = join(root, 'ios/react-nitro.json')
  let adoptedVersion = 0
  try {
    const contents: unknown = await Bun.file(baselinePath).json()
    const baseline = baselineSchema.parse(contents)
    adoptedVersion = baseline.version
  } catch (error) {
    if (isMissingFile(error) === false) throw error
  }
  if (adoptedVersion > nativeProject.version) throw new Error('The iOS project requires a newer react-nitro-cli. Upgrade the SDK before building.')
  const pending = nativeProject.migrations.filter((migration) => migration.version > adoptedVersion)
  const migrations = pending.map((migration) => {
    const path = resolve(import.meta.dir, '..', migration.file)
    return { version: migration.version, summary: migration.summary, path: path }
  })
  const status = migrations.length === 0 ? 'current' : 'pending'
  const skill = resolve(import.meta.dir, '../skills/react-nitro-upgrade/SKILL.md')
  return {
    status: status,
    sdkVersion: manifest.version,
    adoptedVersion: adoptedVersion,
    requiredVersion: nativeProject.version,
    baselinePath: baselinePath,
    skill: skill,
    migrations: migrations,
  }
}

export async function upgrade(root: string, complete: boolean, json: boolean): Promise<void> {
  if (complete) {
    const baseline = { version: nativeProject.version, sdkVersion: manifest.version }
    const contents = JSON.stringify(baseline, undefined, 2)
    const path = join(root, 'ios/react-nitro.json')
    await writeChanged(path, `${contents}\n`)
  }
  const status = await upgradeStatus(root)
  const contents = JSON.stringify(status, undefined, 2)
  if (json) {
    console.log(contents)
  } else {
    console.log(`Native project: ${status.status} (revision ${status.adoptedVersion}/${status.requiredVersion}).`)
    for (const migration of status.migrations) console.log(`${migration.summary}\n${migration.path}`)
  }
}
