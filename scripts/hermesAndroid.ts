import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { run } from '../packages/nitro-ui-cli/src/run'
import { hermes, prebuiltLibraries, prebuiltVersion } from './hermesPrebuilt'

const abis = ['arm64-v8a', 'x86_64'] as const
const libraries = ['libhermesvm.so', 'libjsi.so'] as const
// The app's native build uses these. androidVersion() checks them against the runtime's Gradle build.
const ndkVersion = '29.0.14206865'
const cmakeVersion = '3.22.1'
const minSdk = 26
const fbjni = { version: '0.7.0', sha256: '7e319ae110ac5e5ef18904170aea5c3e753e915d196699d7fd39d36c8e1dfe36' }
const runtimeBuild = resolve(hermes, '../nitro-ui-runtime/android/build.gradle.kts')

/** Changes whenever the Hermes sources, the CMake files that build them, or this recipe change. */
export async function androidVersion() {
  const gradle = await readFile(runtimeBuild, 'utf8')
  const expected = [`ndkVersion = "${ndkVersion}"`, `version = "${cmakeVersion}"`, `minSdk = ${minSdk}`, `com.facebook.fbjni:fbjni:${fbjni.version}`]
  for (const line of expected) {
    if (gradle.includes(line) === false) throw new Error(`Update scripts/hermesAndroid.ts to match ${line} in the runtime's build.gradle.kts.`)
  }
  const inputs = ['prebuilt/android/package.json']
  const cmake = new Bun.Glob('android/**')
  for await (const path of cmake.scan({ cwd: hermes })) inputs.push(path)
  return prebuiltVersion(inputs, [import.meta.path])
}

function androidSdk() {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT
  if (sdk !== undefined) return sdk
  if (process.platform === 'darwin') return join(homedir(), 'Library/Android/sdk')
  if (process.platform === 'linux') return join(homedir(), 'Android/Sdk')
  throw new Error('Set ANDROID_HOME to the Android SDK.')
}

/** Downloads the fbjni prefab that Hermes links against and writes a CMake package for it. */
async function prepareFbjni(temporary: string) {
  const filename = `fbjni-${fbjni.version}.aar`
  const response = await fetch(`https://repo1.maven.org/maven2/com/facebook/fbjni/fbjni/${fbjni.version}/${filename}`)
  if (response.ok === false) throw new Error(`Could not download ${filename}: HTTP ${response.status}.`)
  const bytes = await response.arrayBuffer()
  const digest = createHash('sha256').update(Buffer.from(bytes)).digest('hex')
  if (digest !== fbjni.sha256) throw new Error(`Invalid ${filename}.`)
  await Bun.write(join(temporary, filename), bytes)
  const extract = process.platform === 'win32' ? ['tar', '-xf', filename, '-C', 'fbjni'] : ['unzip', '-q', filename, 'prefab/*', '-d', 'fbjni']
  await mkdir(join(temporary, 'fbjni'))
  await run(extract, temporary)
  const module = join(temporary, 'fbjni/prefab/modules/fbjni').replaceAll('\\', '/')
  const config = `
add_library(fbjni::fbjni SHARED IMPORTED)
set_target_properties(fbjni::fbjni PROPERTIES
  IMPORTED_LOCATION "${module}/libs/android.\${ANDROID_ABI}/libfbjni.so"
  INTERFACE_INCLUDE_DIRECTORIES "${module}/include"
)
`.trimStart()
  await writeFile(join(temporary, 'fbjni/fbjniConfig.cmake'), config)
  return join(temporary, 'fbjni')
}

/** Builds Hermes per ABI with the options and flags an app's Release build compiles it with. */
async function build(temporary: string, staged: string) {
  const { hermescPath, shermesPath } = await import('../packages/nitro-hermes/src/index')
  const sdk = androidSdk()
  const ndk = join(sdk, 'ndk', ndkVersion)
  const cmakeDirectory = join(sdk, 'cmake', cmakeVersion, 'bin')
  const executable = process.platform === 'win32' ? '.exe' : ''
  const cmake = join(cmakeDirectory, `cmake${executable}`)
  const ninja = join(cmakeDirectory, `ninja${executable}`)
  const host = process.platform === 'win32' ? 'windows-x86_64' : `${process.platform}-x86_64`
  const strip = join(ndk, 'toolchains/llvm/prebuilt', host, 'bin', `llvm-strip${executable}`)
  for (const tool of [cmake, ninja, strip]) {
    if (await Bun.file(tool).exists() === false) throw new Error(`Missing ${tool}. Install NDK ${ndkVersion} and CMake ${cmakeVersion} with the Android SDK manager.`)
  }
  const fbjniDirectory = await prepareFbjni(temporary)
  for (const abi of abis) {
    const binary = join(temporary, `build-${abi}`)
    const configure = [
      cmake, '-S', join(hermes, 'android'), '-B', binary, '-G', 'Ninja',
      `-DCMAKE_MAKE_PROGRAM=${ninja}`,
      `-DCMAKE_TOOLCHAIN_FILE=${join(ndk, 'build/cmake/android.toolchain.cmake')}`,
      `-DANDROID_ABI=${abi}`,
      `-DANDROID_PLATFORM=android-${minSdk}`,
      '-DANDROID_STL=c++_shared',
      '-DCMAKE_BUILD_TYPE=RelWithDebInfo',
      '-DCMAKE_CXX_FLAGS=-std=c++20',
      `-DNITRO_HERMESC=${hermescPath}`,
      `-DNITRO_SHERMES=${shermesPath}`,
      `-Dfbjni_DIR=${fbjniDirectory}`,
    ]
    await run(configure, temporary)
    await run([ninja, '-C', binary, 'hermesvm', 'jsi'], temporary)
    const output = join(staged, abi)
    await mkdir(join(output, 'lib'), { recursive: true })
    const built = { 'libhermesvm.so': 'hermes/lib/libhermesvm.so', 'libjsi.so': 'hermes/jsi/libjsi.so' }
    for (const library of libraries) {
      await run([strip, '--strip-unneeded', '-o', join(output, 'lib', library), join(binary, built[library])], temporary)
    }
    // Hermes generates these headers at configure time. Its other headers come from nitro-hermes.
    const headers = new Bun.Glob('**/*.h')
    for (const folder of ['lib/config', 'external/llvh/include']) {
      for await (const header of headers.scan({ cwd: join(binary, 'hermes', folder) })) {
        const destination = join(output, 'include', folder, header)
        await mkdir(dirname(destination), { recursive: true })
        await copyFile(join(binary, 'hermes', folder, header), destination)
      }
    }
  }
}

export async function androidLibraries(version: string, mode: 'prepare' | 'publish', packDirectory?: string) {
  const paths = abis.flatMap((abi) => [...libraries.map((library) => `${abi}/lib/${library}`), `${abi}/include/lib/config/libhermesvm-config.h`])
  await prebuiltLibraries({ platform: 'android', version: version, libraries: paths, build: build }, mode, packDirectory)
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { publish: { type: 'boolean', default: false }, pack: { type: 'string' } } })
  const version = await androidVersion()
  const destination = values.pack === undefined ? undefined : resolve(values.pack)
  if (values.publish) await androidLibraries(version, 'publish')
  else await androidLibraries(version, 'prepare', destination)
}
