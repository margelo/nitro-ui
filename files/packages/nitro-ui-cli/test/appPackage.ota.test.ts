import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, writeFile, copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeAppPackage } from '../src/appPackage'

const evidence = process.env.EVIDENCE_DIR ?? tmpdir()

async function makeRoot() {
  const root = await mkdtemp(join(tmpdir(), 'nitro-app-'))
  await mkdir(join(root, '.nitro/app/Sources/include'), { recursive: true })
  return root
}

async function makeModule(root: string, name: string, ns: string, manifest: string) {
  const directory = join(root, 'modules', name)
  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, 'package.json'), manifest)
  return { directory, name, wrapper: `app-${name.toLowerCase()}`, namespace: ns, androidLibrary: name }
}

test('appInitializer is declared, called once, and compiles', async () => {
  const root = await makeRoot()
  const a = await makeModule(root, 'OtaMod', 'otamod', `{
  // JSONC comment
  "name": "ota-mod",
  "nitroUI": { "ios": { "appInitializer": "otaModInitialize" } },
}`)
  const b = await makeModule(root, 'PlainMod', 'plainmod', '{ "name": "plain-mod" }')
  const c = await makeModule(root, 'AndroidOnly', 'androidonly', '{ "name": "android-only", "nitroUI": { "android": { "x": 1 }, "ios": {} } }')
  await writeAppPackage(root, [a, b, c])
  const sourcePath = join(root, '.nitro/app/Sources/NitroUIApp.cpp')
  const source = await readFile(sourcePath, 'utf8')
  await copyFile(sourcePath, join(evidence, 'NitroUIApp.generated.cpp'))
  console.log('--- generated ---\n' + source)
  expect(source).toContain('extern "C" void otaModInitialize(void);')
  expect(source.match(/otaModInitialize\(\);/g)?.length).toBe(1)
  expect(source.match(/extern "C"/g)?.length).toBe(1)
  const regIdx = source.indexOf('margelo::nitro::otamod::registerHybridClasses();')
  const initIdx = source.indexOf('    otaModInitialize();')
  expect(regIdx).toBeGreaterThan(-1)
  expect(initIdx).toBeGreaterThan(regIdx)

  // Compile and run the generated source with stub autolinking headers.
  const stubs = join(root, 'stubs')
  for (const [mod, ns] of [['OtaMod', 'otamod'], ['PlainMod', 'plainmod'], ['AndroidOnly', 'androidonly']]) {
    await mkdir(join(stubs, mod), { recursive: true })
    await writeFile(join(stubs, mod, `${mod}Autolinking.hpp`), `#pragma once\nnamespace margelo::nitro::${ns} { void registerHybridClasses(); }\n`)
  }
  const mainPath = join(root, 'main.cpp')
  await writeFile(mainPath, `#include "NitroUIApp.h"
#include <cstdio>
#include <string>
static std::string order;
namespace margelo::nitro::otamod { void registerHybridClasses() { order += "reg-ota;"; } }
namespace margelo::nitro::plainmod { void registerHybridClasses() { order += "reg-plain;"; } }
namespace margelo::nitro::androidonly { void registerHybridClasses() { order += "reg-android;"; } }
extern "C" void otaModInitialize(void) { order += "init-ota;"; }
int main() { nitroUIRegisterAppModules(); nitroUIRegisterAppModules(); std::printf("ORDER=%s\\n", order.c_str()); return 0; }
`)
  const binary = join(root, 'prog')
  const compile = spawnSync('c++', ['-std=c++20', '-I', join(root, '.nitro/app/Sources/include'), '-I', stubs, sourcePath, mainPath, '-o', binary], { encoding: 'utf8' })
  console.log('compile status', compile.status, compile.stderr)
  expect(compile.status).toBe(0)
  const run = spawnSync(binary, [], { encoding: 'utf8' })
  console.log(run.stdout)
  expect(run.stdout.trim()).toBe('ORDER=reg-ota;reg-plain;reg-android;init-ota;')
})

test('invalid appInitializer symbol is rejected', async () => {
  const root = await makeRoot()
  const bad = await makeModule(root, 'BadMod', 'badmod', '{ "name": "bad", "nitroUI": { "ios": { "appInitializer": "bad-symbol(); evil" } } }')
  let error: unknown
  try {
    await writeAppPackage(root, [bad])
  } catch (e) {
    error = e
  }
  console.log('invalid symbol error:', String(error).slice(0, 300))
  expect(error).toBeDefined()
  expect(String(error)).toContain('nitroUI.ios.appInitializer')
})

test('no modules still produces compilable source without stray declarations', async () => {
  const root = await makeRoot()
  await writeAppPackage(root, [])
  const source = await readFile(join(root, '.nitro/app/Sources/NitroUIApp.cpp'), 'utf8')
  expect(source).not.toContain('extern "C"')
  const compile = spawnSync('c++', ['-std=c++20', '-fsyntax-only', '-I', join(root, '.nitro/app/Sources/include'), join(root, '.nitro/app/Sources/NitroUIApp.cpp')], { encoding: 'utf8' })
  console.log('empty compile status', compile.status, compile.stderr)
  expect(compile.status).toBe(0)
})
