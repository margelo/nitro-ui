import { cp, lstat, mkdir, readFile, rename, rmdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import manifest from '../package.json'
import nativeProject from '../native-project.json'
import { isMissingFile } from './files'

export async function initializeAndroid(options: {
  root: string
  applicationId: string
  name: string
}): Promise<void> {
  const { root, applicationId, name } = options
  const identifier = z.string().regex(/^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+$/)
  identifier.parse(applicationId)
  const nameSchema = z.string().regex(/^[A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*$/)
  nameSchema.parse(name)
  const source = resolve(import.meta.dir, '../android/project')
  const directory = join(root, 'android')
  try {
    await lstat(directory)
    throw new Error(`${directory} already exists. Native projects are initialized only once.`)
  } catch (error) {
    if (isMissingFile(error) === false) throw error
  }
  await cp(source, directory, { recursive: true, force: false, errorOnExist: true })
  const files = [
    'settings.gradle.kts',
    'app/build.gradle.kts',
    'app/src/main/res/values/strings.xml',
    'app/src/main/java/__PACKAGE_PATH__/MainActivity.kt',
  ]
  for (const file of files) {
    const path = join(directory, file)
    const contents = await readFile(path, 'utf8')
    const configuredName = contents.replaceAll('__APP_NAME__', name)
    const configured = configuredName.replaceAll('__APPLICATION_ID__', applicationId)
    await writeFile(path, configured)
  }
  const java = join(directory, 'app/src/main/java')
  const placeholder = join(java, '__PACKAGE_PATH__')
  const packagePath = applicationId.replaceAll('.', '/')
  const destination = join(java, packagePath)
  await mkdir(destination, { recursive: true })
  const activity = join(placeholder, 'MainActivity.kt')
  const target = join(destination, 'MainActivity.kt')
  await rename(activity, target)
  await rmdir(placeholder)
  const baseline = { version: nativeProject.android.version, sdkVersion: manifest.version }
  const contents = JSON.stringify(baseline, undefined, 2)
  const path = join(directory, 'nitro-ui.json')
  await writeFile(path, `${contents}\n`)
}
