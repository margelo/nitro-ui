import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { prebuiltDirectory, prebuiltVersion } from '../packages/nitro-ui-cli/src/prebuilt'
import { prepare } from '../packages/nitro-ui-cli/src/prepare'
import { run } from '../packages/nitro-ui-cli/src/run'

const root = resolve(import.meta.dir, '..')
const cli = join(root, 'packages/nitro-ui-cli')
const ndkVersion = '29.0.14206865'
const hermesLibraries = ['libhermesvm.so', 'libjsi.so']
// Headers that Hermes' CMake generates, relative to its build directory.
const hermesHeaders = ['lib/config/libhermesvm-config.h', 'external/llvh/include/llvh/Config/config.h', 'external/llvh/include/llvh/Config/llvm-config.h']
// Each Gradle build type, with the CMake build type that its native build runs.
const variants = [{ gradle: 'Debug', cmake: 'Debug' }, { gradle: 'Release', cmake: 'RelWithDebInfo' }]

/** The one match of `pattern`. The build starts from an empty directory, so it leaves one configuration behind. */
async function only(pattern: string, directory: string): Promise<string> {
  const glob = new Bun.Glob(pattern)
  const matches = await Array.fromAsync(glob.scan({ cwd: directory, absolute: true }))
  const [match] = matches
  if (match === undefined || matches.length !== 1) throw new Error(`Expected one ${pattern} in ${directory}, found ${matches.length}.`)
  return match
}

const { values } = parseArgs({ options: { app: { type: 'string' }, abi: { type: 'string', default: 'arm64-v8a,x86_64' } } })
const app = resolve(values.app ?? join(root, 'apps/example'))
const abis = values.abi.split(',')
const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT
if (sdk === undefined) throw new Error('Set ANDROID_HOME to the Android SDK so the script can find the NDK.')
const host = process.platform === 'darwin' ? 'darwin-x86_64' : process.platform === 'win32' ? 'windows-x86_64' : 'linux-x86_64'
const suffix = process.platform === 'win32' ? '.exe' : ''
const strip = join(sdk, 'ndk', ndkVersion, 'toolchains/llvm/prebuilt', host, 'bin', `llvm-strip${suffix}`)
const hermesVersion = await prebuiltVersion('hermes-android', cli)
const librariesVersion = await prebuiltVersion('libraries-android', cli)
if (hermesVersion === undefined || librariesVersion === undefined) throw new Error('Build the prebuilts in a checkout of this repository, with the Hermes submodule at its pinned commit.')

// The app compiles every source, and its native build starts from nothing. `prepare` runs in this process, because
// a command started from here does not see a variable set here. A unit already built here would otherwise be linked,
// and the build would leave nothing of it to collect.
process.env.NITRO_UI_PREBUILT = '0'
await prepare(app, false, undefined)
const configuration = join(app, '.nitro/android')
const staging = join(configuration, 'cxx')
const intermediates = join(configuration, 'runtime-build')
await rm(staging, { recursive: true, force: true })
await rm(intermediates, { recursive: true, force: true })
const project = join(app, 'android')
const wrapper = join(project, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew')
const tasks = variants.map((variant) => `:runtime:externalNativeBuild${variant.gradle}`)
await run([wrapper, '--no-daemon', ...tasks, `-PnitroUIAbis=${abis.join(',')}`], project)

const hermes = prebuiltDirectory('hermes-android', cli)
const libraries = prebuiltDirectory('libraries-android', cli)
await rm(hermes, { recursive: true, force: true })
await rm(libraries, { recursive: true, force: true })
for (const abi of abis) {
  // A Release app ships these libraries, so they come from the Release build. Debug apps link them too.
  const destination = join(hermes, abi)
  await mkdir(destination, { recursive: true })
  const objects = join(intermediates, 'intermediates/cxx/RelWithDebInfo')
  for (const library of hermesLibraries) {
    const source = await only(`*/obj/${abi}/${library}`, objects)
    const target = join(destination, library)
    await cp(source, target)
    // Gradle strips the libraries it packages. Stripping here keeps the archive small.
    await run([strip, '--strip-unneeded', target], root)
  }
  const generated = join(staging, 'RelWithDebInfo')
  for (const header of hermesHeaders) {
    const source = await only(`*/${abi}/hermes/${header}`, generated)
    // CMake puts each generated header behind its own include directory. Here they share one.
    const relative = header.replace('lib/config/', '').replace('external/llvh/include/', '')
    const target = join(destination, 'include', relative)
    const parent = dirname(target)
    await mkdir(parent, { recursive: true })
    await cp(source, target)
  }
  for (const variant of variants) {
    const build = await only(`*/${abi}/build.ninja`, join(staging, variant.cmake))
    const directory = dirname(build)
    const output = join(libraries, abi, variant.cmake)
    await mkdir(output, { recursive: true })
    // The build lists the static libraries the SDK defines, each as `<target>\t<archive>`. The app's modules and
    // what they bring along are not among them. A library that this build type does not link has no archive.
    const listPath = join(directory, 'nitro-ui-libraries.txt')
    const list = await Bun.file(listPath).text()
    let collected = 0
    for (const line of list.split('\n')) {
      const [name, archive] = line.split('\t')
      if (name === undefined || archive === undefined) continue
      const built = await Bun.file(archive).exists()
      if (built === false) continue
      const target = join(output, `lib${name}.a`)
      await cp(archive, target)
      // The debug information names files that only exist on this machine, and is most of an archive's size.
      await run([strip, '--strip-debug', target], root)
      collected += 1
    }
    if (collected === 0) throw new Error(`The ${variant.cmake} build for ${abi} left none of the libraries in ${listPath}.`)
  }
}
await writeFile(join(hermes, 'version'), `${hermesVersion}\n`)
await writeFile(join(libraries, 'version'), `${librariesVersion}\n`)
console.log(`Wrote ${hermes} and ${libraries}`)
