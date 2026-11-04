import { rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { readAppConfig } from './appConfig'
import { writeAppPackage } from './appPackage'
import { writeChanged } from './files'
import { linkNativePackages } from './linkNativePackages'
import { discoverModules, prepareModules } from './nativeModules'
import { upgradeStatus } from './upgrade'

export async function prepare(root: string, clean: boolean): Promise<void> {
  const config = await readAppConfig(root)
  const frameworkDirectory = resolve(import.meta.dir, '..')
  const nativeDirectory = join(root, '.nitro/native')
  const modules = await discoverModules(root, config.modules)
  const moduleNames = modules.map((module) => module.wrapper)
  await linkNativePackages({ directory: nativeDirectory, frameworkDirectory: frameworkDirectory, moduleNames: moduleNames })
  await prepareModules({ root: root, frameworkDirectory: frameworkDirectory, modules: modules, clean: clean })
  await writeAppPackage(root, modules)
  const cli = join(frameworkDirectory, 'src/cli.ts')
  const settings = [
    `NITRO_PROJECT_ROOT = ${root}`,
    `NITRO_CLI_PATH = ${cli}`,
    `NITRO_BUN_BINARY = ${process.execPath}`,
  ]
  const configuration = settings.join('\n')
  const configurationPath = join(root, '.nitro/ReactNitro.xcconfig')
  await writeChanged(configurationPath, `${configuration}\n`)
  const status = await upgradeStatus(root)
  const statusPath = join(root, '.nitro/upgrade.json')
  const contents = JSON.stringify(status, undefined, 2)
  await writeChanged(statusPath, `${contents}\n`)
  if (clean) {
    const buildDirectory = join(root, '.nitro/build')
    await rm(buildDirectory, { recursive: true, force: true })
  }
  console.log(`Prepared ${config.name}: linked framework sources and ${modules.length} local modules.`)
  if (status.status === 'pending') console.log('Native project changes are pending. Run react-nitro upgrade to read the migration guide.')
}
