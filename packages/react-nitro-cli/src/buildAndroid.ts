import { join, resolve } from 'node:path'
import { z } from 'zod'
import { readAppConfig } from './appConfig'
import { prepare } from './prepare'
import { run } from './run'

const abiSchema = z.enum(['arm64-v8a', 'x86_64'])
const artifactSchema = z.object({
  applicationId: z.string().min(1),
  elements: z.array(z.object({
    outputFile: z.string().min(1),
    filters: z.array(z.object({ type: z.string(), identifier: z.string() })),
  })),
})

async function deviceOutput(command: string[], root: string): Promise<string> {
  const query = Bun.spawn(command, { cwd: root, stdout: 'pipe', stderr: 'inherit' })
  const response = new Response(query.stdout)
  const contents = await response.text()
  const status = await query.exited
  if (status !== 0) throw new Error(`${command[0]} exited with status ${status}.`)
  return contents.trim()
}

export async function buildAndroid(options: {
  root: string
  release: boolean
  device: string | undefined
  buildOnly: boolean
  launchOnly: boolean
  abi: string | undefined
  variant: string | undefined
}): Promise<void> {
  const { root, release, device, buildOnly, launchOnly, abi, variant } = options
  if (buildOnly === false && device === undefined) throw new Error('Specify --device <adb serial>, or use --build-only.')
  if (buildOnly && launchOnly) throw new Error('Use either --build-only or --launch-only.')
  let selectedAbi = abi
  let adb: string | undefined
  if (device !== undefined) {
    adb = Bun.which('adb') ?? undefined
    if (adb === undefined) throw new Error('Add the Android SDK platform-tools directory to PATH so the CLI can run adb.')
    const output = await deviceOutput([adb, '-s', device, 'shell', 'getprop', 'ro.product.cpu.abi'], root)
    if (selectedAbi === undefined) selectedAbi = output
  }
  if (selectedAbi !== undefined) abiSchema.parse(selectedAbi)
  if (launchOnly === false) await prepare(root, false)
  const config = await readAppConfig(root)
  const project = resolve(root, config.android.project)
  const defaultVariant = release ? config.android.releaseVariant : config.android.debugVariant
  const selectedVariant = variant ?? defaultVariant
  const variantSchema = z.string().regex(/^[A-Za-z][A-Za-z0-9]*$/)
  variantSchema.parse(selectedVariant)
  const firstLetter = selectedVariant.charAt(0)
  const uppercase = firstLetter.toUpperCase()
  const remainder = selectedVariant.slice(1)
  const capitalized = uppercase + remainder
  const wrapper = join(project, 'gradlew')
  const command = [wrapper, `:${config.android.module}:record${capitalized}ReactNitroApk`]
  if (selectedAbi !== undefined) command.push(`-PreactNitroAbis=${selectedAbi}`)
  if (launchOnly === false) await run(command, project)
  const metadataPath = join(root, '.nitro/android/apks', `${selectedVariant}.json`)
  const metadataFile = Bun.file(metadataPath)
  if (launchOnly && await metadataFile.exists() === false) throw new Error(`No ${selectedVariant} build yet. Build the app before using --launch-only.`)
  const contents: unknown = await metadataFile.json()
  const metadata = artifactSchema.parse(contents)
  const apks = metadata.elements.filter((element) => {
    return element.filters.every((filter) => filter.type === 'ABI' && filter.identifier === selectedAbi)
  })
  const [apk] = apks
  if (apk === undefined || apks.length !== 1) throw new Error('The variant must produce a universal APK or one APK matching the selected device ABI.')
  if (launchOnly === false) console.log(`Built ${metadata.applicationId}: ${apk.outputFile}`)
  if (buildOnly || device === undefined || adb === undefined) return
  if (launchOnly === false) await run([adb, '-s', device, 'install', '-r', apk.outputFile], root)
  const launcher = await deviceOutput([adb, '-s', device, 'shell', 'cmd', 'package', 'resolve-activity', '--brief', '--query-flags', '0', '-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER', '-p', metadata.applicationId], root)
  const lines = launcher.split(/\r?\n/)
  const component = lines.at(-1)
  const componentSchema = z.string().regex(/^[A-Za-z0-9_.$]+\/[A-Za-z0-9_.$]+$/)
  const resolved = componentSchema.safeParse(component)
  if (resolved.success === false) throw new Error(`Android could not resolve a launcher Activity for ${metadata.applicationId}: ${launcher}`)
  await run([adb, '-s', device, 'shell', 'am', 'start', '-W', '-n', resolved.data], root)
}
