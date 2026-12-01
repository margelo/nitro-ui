#!/usr/bin/env bun
import { cp, mkdir, readdir, unlink, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import { initializeIOS } from 'react-nitro-cli/init-ios'
import { initializeAndroid } from 'react-nitro-cli/init-android'
import manifest from '../package.json'

try {
  const { positionals, values } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      'no-install': { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  })
  const [destination] = positionals
  if (values.help || destination === undefined) {
    console.log('Usage: bunx create-react-nitro MyApp [--no-install]')
  } else {
    const directory = resolve(destination)
    const name = basename(directory)
    const nameSchema = z.string().regex(/^[A-Za-z][A-Za-z0-9]*$/, 'Use an app name containing letters and numbers, starting with a letter.')
    nameSchema.parse(name)
    await mkdir(directory, { recursive: true })
    const files = await readdir(directory)
    if (files.length !== 0) throw new Error(`${directory} must be empty.`)
    const template = resolve(import.meta.dir, '../template')
    await cp(template, directory, { recursive: true })
    const packageName = name.toLowerCase()
    const dependencies = {
      'react-nitro-renderer': manifest.version,
      'react-nitro-cli': manifest.version,
      react: '19.3.0',
      'react-dom': '19.3.0',
    }
    const appManifest = {
      name: packageName,
      private: true,
      type: 'module',
      workspaces: ['Modules/*'],
      scripts: {
        postinstall: 'react-nitro prepare',
        start: 'react-nitro start',
        ios: 'react-nitro ios',
        android: 'react-nitro android',
        web: 'react-nitro web',
        'build:web': 'react-nitro bundle --platform web --release --output dist/web',
        typecheck: 'tsc --noEmit && tsc --noEmit -p tsconfig.web.json',
      },
      dependencies: dependencies,
      devDependencies: { '@types/react': '19.3.0', typescript: '7.0.2' },
    }
    const packagePath = join(directory, 'package.json')
    const packageContents = JSON.stringify(appManifest, undefined, 2)
    await writeFile(packagePath, `${packageContents}\n`)
    const config = { name: name }
    const configContents = JSON.stringify(config, undefined, 2)
    const configPath = join(directory, 'app.json')
    await writeFile(configPath, `${configContents}\n`)
    const ignorePath = join(directory, 'gitignore')
    const ignoreContents = await Bun.file(ignorePath).text()
    const destinationIgnore = join(directory, '.gitignore')
    await writeFile(destinationIgnore, ignoreContents)
    await unlink(ignorePath)
    await initializeIOS({ root: directory, bundleIdentifier: `com.example.${packageName}`, displayName: name })
    await initializeAndroid({ root: directory, applicationId: `com.example.${packageName}`, name: name })
    if (values['no-install'] === false) {
      const child = Bun.spawn(['bun', 'install'], { cwd: directory, stdout: 'inherit', stderr: 'inherit' })
      const status = await child.exited
      if (status !== 0) throw new Error(`Dependency installation exited with status ${status}.`)
    }
    console.log(`Created ${name}.\n\ncd ${destination}\nbun run start\n\nPress i or a in the dev server to build and open the app, or w to open it in the browser. Open ios/ReactNitro.xcodeproj to build in Xcode. Open android/ in Android Studio or run bun run android --device <adb serial>. Your native code and project settings live in ios/ and android/.`)
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(message)
  process.exitCode = 1
}
