// Builds an unsigned Release IPA for a generic iOS device, so CI checks the device build that the simulator build skips.
import { mkdir, readdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { readAppConfig } from '../../packages/nitro-ui-cli/src/appConfig'
import { run } from '../../packages/nitro-ui-cli/src/run'

const [rootArgument, outputArgument] = process.argv.slice(2)
if (rootArgument === undefined || outputArgument === undefined) throw new Error('Usage: bun .github/scripts/build-ipa.ts <app directory> <output.ipa>')
const root = resolve(rootArgument)
const output = resolve(outputArgument)
const config = await readAppConfig(root)
const derivedData = join(root, '.nitro/build-device')
await run([
  'xcodebuild', '-project', resolve(root, config.ios.project), '-scheme', config.ios.scheme,
  '-configuration', 'Release', '-destination', 'generic/platform=iOS', '-derivedDataPath', derivedData,
  'CODE_SIGNING_ALLOWED=NO', 'build',
], root)
const products = join(derivedData, 'Build/Products/Release-iphoneos')
const entries = await readdir(products)
const apps = entries.filter((entry) => entry.endsWith('.app'))
const [app] = apps
if (app === undefined || apps.length !== 1) throw new Error(`Expected one app in ${products}, found ${apps.length}.`)
const staging = join(derivedData, 'ipa')
await rm(staging, { recursive: true, force: true })
const payload = join(staging, 'Payload')
await mkdir(payload, { recursive: true })
await run(['ditto', join(products, app), join(payload, app)], root)
await rm(output, { force: true })
await run(['ditto', '-c', '-k', '--sequesterRsrc', '--keepParent', payload, output], root)
console.log(`Built ${output}`)
