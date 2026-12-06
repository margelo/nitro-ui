import { join } from 'node:path'
import { z } from 'zod'
import { packageDirectory } from './packageDirectory'

const configurations = ['Debug', 'Release'] as const
const sdks = ['iphoneos', 'iphonesimulator'] as const
const manifestSchema = z.object({ version: z.string(), optionalDependencies: z.record(z.string(), z.string()).optional() })

export type HermesBuild = { kind: 'prebuilt', directory: string, version: string } | { kind: 'source', reason: string }

async function readManifest(directory: string) {
  const contents: unknown = await Bun.file(join(directory, 'package.json')).json()
  return manifestSchema.parse(contents)
}

/** Uses the prebuilt iOS libraries when nitro-hermes-apple is installed at the version nitro-hermes pins. */
export async function resolveHermesBuild(hermesDirectory: string, fromSource: boolean): Promise<HermesBuild> {
  if (fromSource) return { kind: 'source', reason: 'app.json sets hermes.fromSource' }
  const hermesManifest = await readManifest(hermesDirectory)
  const expected = hermesManifest.optionalDependencies?.['nitro-hermes-apple']
  if (expected === undefined) return { kind: 'source', reason: `nitro-hermes ${hermesManifest.version} has no prebuilt libraries` }
  // The monorepo links the workspace package, which only has libraries after a manual build.
  if (expected.startsWith('workspace:')) return { kind: 'source', reason: 'the NitroUI workspace builds Hermes from source' }
  let directory: string
  try {
    directory = packageDirectory('nitro-hermes-apple', hermesDirectory)
  } catch {
    return { kind: 'source', reason: 'nitro-hermes-apple is not installed' }
  }
  const manifest = await readManifest(directory)
  if (manifest.version !== expected) return { kind: 'source', reason: `nitro-hermes-apple is ${manifest.version}, but nitro-hermes needs ${expected}` }
  for (const configuration of configurations) {
    for (const sdk of sdks) {
      const library = join(directory, 'Prebuilt', sdk, `libHermes${configuration}.a`)
      const exists = await Bun.file(library).exists()
      if (exists === false) return { kind: 'source', reason: `nitro-hermes-apple is missing ${sdk}/libHermes${configuration}.a` }
    }
  }
  return { kind: 'prebuilt', directory: directory, version: manifest.version }
}

/** SwiftPM picks the Debug or Release library. The app adds the folder for the SDK it builds for. */
export function hermesBuildSettings(build: HermesBuild): string[] {
  if (build.kind === 'source') return []
  return ['LIBRARY_SEARCH_PATHS = $(inherited) $(NITRO_PROJECT_ROOT)/.nitro/native/nitro-hermes/Prebuilt/$(PLATFORM_NAME)']
}
