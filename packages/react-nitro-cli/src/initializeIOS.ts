import { cp, lstat, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import manifest from '../package.json'
import nativeProject from '../native-project.json'
import { isMissingFile } from './files'

export async function initializeIOS(options: {
  root: string
  bundleIdentifier: string
  displayName: string
}): Promise<void> {
  const { root, bundleIdentifier, displayName } = options
  const identifier = z.string().regex(/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/)
  identifier.parse(bundleIdentifier)
  const source = resolve(import.meta.dir, '../ios')
  const directory = join(root, 'ios')
  try {
    await lstat(directory)
    throw new Error(`${directory} already exists. Native projects are initialized only once.`)
  } catch (error) {
    if (isMissingFile(error) === false) throw error
  }
  await cp(source, directory, { recursive: true, force: false, errorOnExist: true })
  const projectPath = join(directory, 'ReactNitro.xcodeproj/project.pbxproj')
  const project = await readFile(projectPath, 'utf8')
  const configuredProject = project.replaceAll('__BUNDLE_IDENTIFIER__', bundleIdentifier)
  await writeFile(projectPath, configuredProject)
  const escapedAmpersands = displayName.replaceAll('&', '&amp;')
  const escapedOpening = escapedAmpersands.replaceAll('<', '&lt;')
  const escapedName = escapedOpening.replaceAll('>', '&gt;')
  const plistPath = join(directory, 'ReactNitro/Info.plist')
  const plist = await readFile(plistPath, 'utf8')
  const configuredPlist = plist.replace('__DISPLAY_NAME__', escapedName)
  await writeFile(plistPath, configuredPlist)
  const baseline = { version: nativeProject.ios.version, sdkVersion: manifest.version }
  const contents = JSON.stringify(baseline, undefined, 2)
  const baselinePath = join(directory, 'react-nitro.json')
  await writeFile(baselinePath, `${contents}\n`)
}
