#!/usr/bin/env bun
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'

try {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      root: { type: 'string' },
      output: { type: 'string' },
      entry: { type: 'string' },
      'asset-catalog': { type: 'string' },
      'android-assets-dir': { type: 'string' },
      'static-framework-output': { type: 'string' },
      'sourcemap-output': { type: 'string' },
      'ota-artifacts-dir': { type: 'string' },
      'build-configuration': { type: 'string' },
      'base-dir': { type: 'string' },
      'output-dir': { type: 'string' },
      'release-id': { type: 'string' },
      'previous-bundle': { type: 'string', multiple: true },
      'no-sourcemap': { type: 'boolean', default: false },
      compare: { type: 'string' },
      explain: { type: 'boolean', default: false },
      device: { type: 'string' },
      abi: { type: 'string' },
      variant: { type: 'string' },
      platform: { type: 'string' },
      release: { type: 'boolean', default: false },
      clean: { type: 'boolean', default: false },
      xcode: { type: 'boolean', default: false },
      'build-only': { type: 'boolean', default: false },
      'launch-only': { type: 'boolean', default: false },
      'no-install': { type: 'boolean', default: false },
      'skip-build': { type: 'boolean', default: false },
      'test-name-pattern': { type: 'string', short: 't' },
      'test-timeout': { type: 'string' },
      'launch-timeout': { type: 'string' },
      json: { type: 'boolean', default: false },
      complete: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  })
  const workingDirectory = process.cwd()
  const root = resolve(values.root ?? workingDirectory)
  const [command, name] = positionals
  if (values.help || command === undefined) {
    console.log('nitro-ui start\nnitro-ui prepare [--clean]\nnitro-ui ios --device <UDID> [--release]\nnitro-ui ios --build-only [--release]\nnitro-ui android --device <adb-serial> [--release] [--launch-only]\nnitro-ui android --build-only [--abi arm64-v8a|x86_64]\nnitro-ui test --platform ios|android [--device <id>] [--skip-build] [-t <name pattern>] [--test-timeout <ms>] [file patterns...]\nnitro-ui module <Name> [--no-install]\nnitro-ui upgrade [--json] [--complete] [--platform ios|android]\nnitro-ui fingerprint [--platform ios|android] [--explain] [--json] [--compare <fingerprint.json>]\nnitro-ui bundle-ota --platform ios|android --base-dir <dir> --output-dir <dir> [--release-id <id>] [--previous-bundle <file.hbc>]... [--no-sourcemap] [--json]\nnitro-ui bundle --output <file> [--release] [--platform ios|android] [--asset-catalog <directory> | --android-assets-dir <directory>] [--static-framework-output <file.c> [--sourcemap-output <file.map>]] [--ota-artifacts-dir <directory>] [--build-configuration <android variant>]')
  } else {
    switch (command) {
      case 'start':
        const { start } = await import('./start')
        await start(root)
        break
      case 'prepare':
        const { prepare } = await import('./prepare')
        await prepare(root, values.clean)
        break
      case 'ios':
        const { buildIOS } = await import('./buildIOS')
        await buildIOS({ root: root, release: values.release, device: values.device, buildOnly: values['build-only'] })
        break
      case 'android':
        const { buildAndroid } = await import('./buildAndroid')
        await buildAndroid({ root: root, release: values.release, device: values.device, buildOnly: values['build-only'], launchOnly: values['launch-only'], abi: values.abi, variant: values.variant })
        break
      case 'bundle':
        const { bundleApp } = await import('./bundleApp')
        await bundleApp({
          root: root,
          release: values.release,
          output: values.output,
          entry: values.entry,
          assetCatalog: values['asset-catalog'],
          androidAssetsDirectory: values['android-assets-dir'],
          staticFrameworkOutput: values['static-framework-output'],
          sourceMapOutput: values['sourcemap-output'],
          otaArtifactsDirectory: values['ota-artifacts-dir'],
          buildConfiguration: values['build-configuration'],
          platform: values.platform,
          xcode: values.xcode,
        })
        break
      case 'fingerprint': {
        const { runFingerprintCommand } = await import('./fingerprint')
        await runFingerprintCommand({
          root: root,
          platform: values.platform,
          explain: values.explain,
          json: values.json,
          comparePath: values.compare,
        })
        break
      }
      case 'bundle-ota': {
        const { runBundleOTACommand } = await import('./bundleOTA')
        await runBundleOTACommand({
          root: root,
          platform: values.platform,
          entry: values.entry,
          baseDirectory: values['base-dir'],
          outputDirectory: values['output-dir'],
          releaseId: values['release-id'],
          previousBundles: values['previous-bundle'] ?? [],
          noSourceMap: values['no-sourcemap'],
          json: values.json,
        })
        break
      }
      case 'test':
        const { test } = await import('./test')
        await test({
          root: root,
          platform: values.platform,
          device: values.device,
          patterns: positionals.slice(1),
          build: values['skip-build'] === false,
          testNamePattern: values['test-name-pattern'],
          testTimeout: values['test-timeout'],
          launchTimeout: values['launch-timeout'],
        })
        break
      case 'module':
        if (name === undefined) throw new Error('Specify a module name, for example: nitro-ui module Greeter')
        const { createModule } = await import('./createModule')
        await createModule(root, name, values['no-install'] === false)
        break
      case 'upgrade':
        const { upgrade } = await import('./upgrade')
        await upgrade(root, values.complete, values.json, values.platform)
        break
      default:
        throw new Error(`Unknown command: ${command}`)
    }
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(message)
  process.exitCode = 1
}
