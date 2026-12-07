import { join } from 'node:path'
import { z } from 'zod'
import { packageDirectory } from './packageDirectory'

const appleLibraries = ['Debug', 'Release'].flatMap((configuration) => {
  return ['iphoneos', 'iphonesimulator'].map((sdk) => `${sdk}/libHermes${configuration}.a`)
})
// nitro-hermes-android has the ABIs the app builds by default. CMake compiles Hermes for any other ABI.
const androidLibraries = ['arm64-v8a', 'x86_64'].flatMap((abi) => {
  return ['libhermesvm.so', 'libjsi.so'].map((library) => `${abi}/lib/${library}`)
})
const platforms = {
  ios: { name: 'nitro-hermes-apple', libraries: appleLibraries },
  android: { name: 'nitro-hermes-android', libraries: androidLibraries },
}
const manifestSchema = z.object({ version: z.string(), optionalDependencies: z.record(z.string(), z.string()).optional() })

export type HermesPlatform = keyof typeof platforms
export type HermesBuild = { kind: 'prebuilt', directory: string, version: string } | { kind: 'source', reason: string }

async function readManifest(directory: string) {
  const contents: unknown = await Bun.file(join(directory, 'package.json')).json()
  return manifestSchema.parse(contents)
}

/** Uses the prebuilt libraries when the platform's package is installed at the version nitro-hermes pins. */
export async function resolveHermesBuild(hermesDirectory: string, fromSource: boolean, platform: HermesPlatform): Promise<HermesBuild> {
  if (fromSource) return { kind: 'source', reason: 'app.json sets hermes.fromSource' }
  const { name, libraries } = platforms[platform]
  const hermesManifest = await readManifest(hermesDirectory)
  const expected = hermesManifest.optionalDependencies?.[name]
  if (expected === undefined) return { kind: 'source', reason: `nitro-hermes ${hermesManifest.version} has no prebuilt libraries` }
  // The monorepo links the workspace package, which only has libraries after a manual build.
  if (expected.startsWith('workspace:')) return { kind: 'source', reason: 'the NitroUI workspace builds Hermes from source' }
  let directory: string
  try {
    directory = packageDirectory(name, hermesDirectory)
  } catch {
    return { kind: 'source', reason: `${name} is not installed` }
  }
  const manifest = await readManifest(directory)
  if (manifest.version !== expected) return { kind: 'source', reason: `${name} is ${manifest.version}, but nitro-hermes needs ${expected}` }
  for (const library of libraries) {
    const exists = await Bun.file(join(directory, 'Prebuilt', library)).exists()
    if (exists === false) return { kind: 'source', reason: `${name} is missing ${library}` }
  }
  return { kind: 'prebuilt', directory: directory, version: manifest.version }
}

/** SwiftPM picks the Debug or Release library. The app adds the folder for the SDK it builds for. */
export function hermesBuildSettings(build: HermesBuild): string[] {
  if (build.kind === 'source') return []
  return ['LIBRARY_SEARCH_PATHS = $(inherited) $(NITRO_PROJECT_ROOT)/.nitro/native/nitro-hermes/Prebuilt/$(PLATFORM_NAME)']
}
