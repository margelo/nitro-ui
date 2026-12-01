#!/usr/bin/env bun
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { buildIOS } from './buildIOS'
import { buildAndroid } from './buildAndroid'
import { bundleApp } from './bundleApp'
import { createModule } from './createModule'
import { prepare } from './prepare'
import { start } from './start'
import { test } from './test'
import { upgrade } from './upgrade'
import { web } from './web'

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
    console.log('react-nitro start\nreact-nitro web\nreact-nitro prepare [--clean]\nreact-nitro ios --device <UDID> [--release]\nreact-nitro ios --build-only [--release]\nreact-nitro android --device <adb-serial> [--release] [--launch-only]\nreact-nitro android --build-only [--abi arm64-v8a|x86_64]\nreact-nitro test --platform ios|android|web [--device <id>] [--skip-build] [-t <name pattern>] [--test-timeout <ms>] [file patterns...]\nreact-nitro module <Name> [--no-install]\nreact-nitro upgrade [--json] [--complete] [--platform ios|android]\nreact-nitro bundle --output <file> [--release] [--platform ios|android|web] [--asset-catalog <directory> | --android-assets-dir <directory>] [--static-framework-output <file.c>]')
  } else {
    switch (command) {
      case 'start':
        await start(root)
        break
      case 'web':
        await web(root)
        break
      case 'prepare':
        await prepare(root, values.clean)
        break
      case 'ios':
        await buildIOS({ root: root, release: values.release, device: values.device, buildOnly: values['build-only'] })
        break
      case 'android':
        await buildAndroid({ root: root, release: values.release, device: values.device, buildOnly: values['build-only'], launchOnly: values['launch-only'], abi: values.abi, variant: values.variant })
        break
      case 'bundle':
        await bundleApp({
          root: root,
          release: values.release,
          output: values.output,
          entry: values.entry,
          assetCatalog: values['asset-catalog'],
          androidAssetsDirectory: values['android-assets-dir'],
          staticFrameworkOutput: values['static-framework-output'],
          platform: values.platform,
          xcode: values.xcode,
        })
        break
      case 'test':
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
        if (name === undefined) throw new Error('Specify a module name, for example: react-nitro module Greeter')
        await createModule(root, name, values['no-install'] === false)
        break
      case 'upgrade':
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
