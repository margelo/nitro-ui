import { cp } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { run } from '../../react-nitro-cli/src/run'

const upstreamManifest = z.object({ version: z.string() })

export async function buildCompilers(source: string, directory: string, destination: string) {
  const versionPath = join(source, 'npm/hermes-compiler/package.json')
  const file = Bun.file(versionPath)
  const contents: unknown = await file.json()
  const { version } = upstreamManifest.parse(contents)
  const hostFlags = process.platform === 'linux'
    ? ['-DHERMES_STATIC_LINK=ON', '-DHERMES_ENABLE_INTL=OFF']
    : ['-DHERMES_APPLE_TARGET_PLATFORM=macosx', '-DHERMES_ENABLE_INTL=ON']

  // Configure an optimized host compiler build from the pinned Hermes sources.
  await run([
    'cmake', '-S', source, '-B', directory, '-G', 'Ninja',
    '-DCMAKE_BUILD_TYPE=Release', ...hostFlags,
    '-DHERMES_ENABLE_TEST_SUITE=OFF',
    '-DHERMES_ALLOW_BOOST_CONTEXT=0', '-DHERMES_ENABLE_DEBUGGER=OFF',
    '-DHERMES_SLOW_DEBUG=OFF', `-DHERMES_RELEASE_VERSION=${version}`,
  ], source)
  // Build shermes for generated FFI bindings and hermesc for release bytecode.
  await run(['cmake', '--build', directory, '--target', 'shermes', 'hermesc', '--parallel', process.env.CMAKE_BUILD_PARALLEL_LEVEL ?? '8'], source)
  for (const name of ['shermes', 'hermesc']) {
    const binary = join(directory, 'bin', name)
    const target = join(destination, name)
    await cp(binary, target)
  }
}
