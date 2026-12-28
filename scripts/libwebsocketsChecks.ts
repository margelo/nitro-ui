// Records the results of libwebsockets' configure checks in packages/nitro-networking/android/libwebsockets-checks.cmake.
// Run it after changing the NDK version, the minimum SDK, or the mbedtls or libwebsockets submodules.
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { run } from '../packages/nitro-ui-cli/src/run'

const networking = resolve(import.meta.dir, '../packages/nitro-networking')
const transport = join(networking, 'third-party')
const output = join(networking, 'android/libwebsockets-checks.cmake')
const abis = ['arm64-v8a', 'armeabi-v7a', 'x86', 'x86_64'] as const
// Debug and Release apps must get the same results, so the script records both and compares them.
const buildTypes = ['Debug', 'RelWithDebInfo'] as const
// The checks are defined in these files. The results stay valid while they and the mbedtls version are unchanged.
const inputs = ['libwebsockets/CMakeLists.txt', 'libwebsockets/lib/CMakeLists.txt', 'libwebsockets/lib/tls/CMakeLists.txt', 'libwebsockets/lib/tls/mbedtls/CMakeLists.txt', 'mbedtls/CMakeLists.txt']
const runtimeBuild = resolve(networking, '../nitro-ui-runtime/android/build.gradle.kts')
// CMake's check modules describe their cache entries like this.
const checkDescription = /^\/\/(Have function|Have include|Have symbol|Have library|Test) /

async function gradleSetting(pattern: RegExp) {
  const gradle = await readFile(runtimeBuild, 'utf8')
  const match = pattern.exec(gradle)
  if (match?.[1] === undefined) throw new Error(`Could not find ${pattern.source} in ${runtimeBuild}.`)
  return match[1]
}

function androidSdk() {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT
  if (sdk !== undefined) return sdk
  if (process.platform === 'darwin') return join(homedir(), 'Library/Android/sdk')
  if (process.platform === 'linux') return join(homedir(), 'Android/Sdk')
  throw new Error('Set ANDROID_HOME to the Android SDK.')
}

/** Reads the check results from a CMake cache. */
async function checkResults(cache: string) {
  const lines = (await readFile(cache, 'utf8')).split('\n')
  const results = new Map<string, string>()
  for (let index = 1; index < lines.length; index++) {
    const line = lines[index]
    const description = lines[index - 1]
    if (line === undefined || description === undefined || checkDescription.test(description) === false) continue
    const match = /^([A-Za-z0-9_]+):INTERNAL=(.*)$/.exec(line)
    if (match?.[1] === undefined || match[2] === undefined) continue
    // mbedtls finds Threads before libwebsockets-checks.cmake runs, so CMake's own entries don't need recording.
    if (match[1].startsWith('CMAKE_')) continue
    results.set(match[1], match[2])
  }
  return results
}

const ndkVersion = await gradleSetting(/ndkVersion = "([^"]+)"/)
const cmakeVersion = await gradleSetting(/version = "([^"]+)"/)
const minSdk = await gradleSetting(/minSdk = (\d+)/)
const sdk = androidSdk()
const ndk = join(sdk, 'ndk', ndkVersion)
const executable = process.platform === 'win32' ? '.exe' : ''
const cmakeDirectory = join(sdk, 'cmake', cmakeVersion, 'bin')
const temporary = await mkdtemp(join(tmpdir(), 'nitro-libwebsockets-checks-'))
try {
  const project = `
cmake_minimum_required(VERSION 3.22.1)
project(NitroLibwebsocketsChecks LANGUAGES C CXX ASM)
set(NITRO_LWS_RUN_CHECKS ON)
include("${join(networking, 'android/transport.cmake').replaceAll('\\', '/')}")
`.trimStart()
  await writeFile(join(temporary, 'CMakeLists.txt'), project)
  let recorded: Map<string, string> | undefined
  for (const abi of abis) {
    for (const buildType of buildTypes) {
      const binary = join(temporary, `build-${abi}-${buildType}`)
      await run([
        join(cmakeDirectory, `cmake${executable}`), '-S', temporary, '-B', binary, '-G', 'Ninja',
        `-DCMAKE_MAKE_PROGRAM=${join(cmakeDirectory, `ninja${executable}`)}`,
        `-DCMAKE_TOOLCHAIN_FILE=${join(ndk, 'build/cmake/android.toolchain.cmake')}`,
        `-DANDROID_ABI=${abi}`,
        `-DANDROID_PLATFORM=android-${minSdk}`,
        '-DANDROID_STL=c++_shared',
        `-DCMAKE_BUILD_TYPE=${buildType}`,
        '-DCMAKE_CXX_FLAGS=-std=c++20',
      ], temporary)
      const results = await checkResults(join(binary, 'CMakeCache.txt'))
      if (results.size === 0) throw new Error(`No check results in ${binary}.`)
      if (recorded === undefined) {
        recorded = results
        continue
      }
      const names = new Set([...recorded.keys(), ...results.keys()])
      for (const name of names) {
        // One list serves every ABI and build type, so the script stops if they ever differ.
        if (recorded.get(name) !== results.get(name)) throw new Error(`${name} is ${recorded.get(name)} for ${abis[0]} ${buildTypes[0]}, but ${results.get(name)} for ${abi} ${buildType}.`)
      }
    }
  }
  if (recorded === undefined) throw new Error('No ABIs to record.')
  const names = [...recorded.keys()].toSorted()
  const lines = names.map((name) => `  set(${name} "${recorded.get(name)}")`)
  const hashes: string[] = []
  for (const input of inputs) {
    const bytes = await readFile(join(transport, input))
    hashes.push(createHash('sha256').update(bytes).digest('hex'))
  }
  const contents = `
# Generated by \`bun scripts/libwebsocketsChecks.ts\`. Do not edit.
# Results of libwebsockets' configure checks, so that a clean Android build skips about a hundred test compiles.
# They apply while the NDK, the minimum SDK, the ABI, and the files that define the checks match the ones they were
# recorded with. Otherwise libwebsockets runs its checks as usual.
set(NITRO_LWS_INPUTS ${inputs.join(' ')})
set(NITRO_LWS_EXPECTED ${hashes.join(' ')})
set(NITRO_LWS_ACTUAL "")
foreach(INPUT IN LISTS NITRO_LWS_INPUTS)
  file(SHA256 "\${TRANSPORT}/\${INPUT}" NITRO_LWS_HASH)
  list(APPEND NITRO_LWS_ACTUAL "\${NITRO_LWS_HASH}")
endforeach()
set(NITRO_LWS_ABIS ${abis.join(' ')})
if(ANDROID_NDK_REVISION STREQUAL "${ndkVersion}" AND ANDROID_PLATFORM STREQUAL "android-${minSdk}" AND ANDROID_ABI IN_LIST NITRO_LWS_ABIS AND NITRO_LWS_ACTUAL STREQUAL NITRO_LWS_EXPECTED)
${lines.join('\n')}
endif()
`.trimStart()
  await writeFile(output, contents)
  console.log(`Wrote ${output}`)
} finally {
  await rm(temporary, { recursive: true, force: true })
}
