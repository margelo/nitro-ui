#!/usr/bin/env bun
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { buildIOS } from './buildIOS'
import { buildAndroid } from './buildAndroid'
import { readAppConfig } from './appConfig'
import { initializeAndroid } from './initializeAndroid'
import { initializeIOS } from './initializeIOS'
import { bundleApp } from './bundleApp'
import { createModule } from './createModule'
import { prepare } from './prepare'
import { upgrade } from './upgrade'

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
      device: { type: 'string' },
      abi: { type: 'string' },
      variant: { type: 'string' },
      platform: { type: 'string' },
      release: { type: 'boolean', default: false },
      clean: { type: 'boolean', default: false },
      xcode: { type: 'boolean', default: false },
      'build-only': { type: 'boolean', default: false },
      'no-install': { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
      complete: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  })
  const workingDirectory = process.cwd()
  const root = resolve(values.root ?? workingDirectory)
  const [command, name] = positionals
  if (values.help || command === undefined) {
    console.log('react-nitro prepare [--clean]\nreact-nitro ios --device <UDID> [--release]\nreact-nitro ios --build-only [--release]\nreact-nitro android --device <adb-serial> [--release]\nreact-nitro android --build-only [--abi arm64-v8a|x86_64]\nreact-nitro init <ios|android>\nreact-nitro module <Name> [--no-install]\nreact-nitro upgrade [--json] [--complete] [--platform ios|android]\nreact-nitro bundle --output <file> [--release] [--asset-catalog <directory> | --android-assets-dir <directory>]')
  } else {
    switch (command) {
      case 'prepare':
        await prepare(root, values.clean)
        break
      case 'ios':
        await buildIOS({ root: root, release: values.release, device: values.device, buildOnly: values['build-only'] })
        break
      case 'android':
        await buildAndroid({ root: root, release: values.release, device: values.device, buildOnly: values['build-only'], abi: values.abi, variant: values.variant })
        break
      case 'init': {
        const config = await readAppConfig(root)
        const packageName = config.name.toLowerCase()
        const identifier = `com.example.${packageName}`
        if (name === 'android') await initializeAndroid({ root: root, applicationId: identifier, name: config.name })
        else if (name === 'ios') await initializeIOS({ root: root, bundleIdentifier: identifier, displayName: config.name })
        else throw new Error('Specify a native platform: react-nitro init android or react-nitro init ios')
        await prepare(root, false)
        break
      }
      case 'bundle':
        await bundleApp({
          root: root,
          release: values.release,
          output: values.output,
          entry: values.entry,
          assetCatalog: values['asset-catalog'],
          androidAssetsDirectory: values['android-assets-dir'],
          xcode: values.xcode,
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
