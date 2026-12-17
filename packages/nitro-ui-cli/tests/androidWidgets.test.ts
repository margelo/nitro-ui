import { afterEach, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { prepareAndroidWidgets } from '../src/androidWidgets'
import { readAppConfig } from '../src/appConfig'
import { bundleApp } from '../src/bundleApp'
import { readWidgetDeclarations } from '../src/widgets'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

// Inside the widgets example, so the widget's imports resolve like they do in an app.
async function createApp() {
  const directory = resolve(import.meta.dir, '../../../apps/widgets-example/.nitro')
  await mkdir(directory, { recursive: true })
  const root = await mkdtemp(join(directory, 'android-widgets-test-'))
  roots.push(root)
  await Bun.write(join(root, 'app.json'), '{ "name": "WidgetsTest", "entry": "index.ts" }')
  await Bun.write(join(root, 'package.json'), '{ "name": "widgets-test" }')
  await Bun.write(join(root, 'index.ts'), "console.log('app')")
  await Bun.write(join(root, 'staging.env'), 'NITRO_PUBLIC_API=https://staging.example.com')
  const widget = join(root, 'widgets/Test.widget.tsx')
  await Bun.write(widget, `
import { defineWidget, Text } from 'nitro-ui-widgets'

export default defineWidget({
  kind: 'test',
  displayName: 'Test',
  description: 'Test',
  families: ['small'],
  placeholder: {},
  timeline() {
    return { entries: [{ date: new Date(), data: {} }], refresh: 'never' }
  },
  render() {
    return <Text>{(__DEV__ ? 'development build ' : 'release build ') + process.env.NITRO_PUBLIC_API}</Text>
  },
})
`.trimStart())
  return { root: root, widgets: [widget] }
}

async function bundle(root: string, release: boolean) {
  await bundleApp({
    root: root,
    release: release,
    output: 'assets/main.js',
    entry: undefined,
    assetCatalog: undefined,
    androidAssetsDirectory: 'images',
    platform: 'android',
    xcode: false,
    envFile: join(root, 'staging.env'),
  })
  return Bun.file(join(root, 'assets/NitroWidgetBundle/widgets.js'))
}

test('the Android widget bundle uses the build type and env file of the app bundle', async () => {
  const app = await createApp()
  await prepareAndroidWidgets(app.root, await readAppConfig(app.root), await readWidgetDeclarations(app.widgets), app.widgets)
  const development = await (await bundle(app.root, false)).text()
  expect(development).toContain('development build ')
  expect(development).toContain('https://staging.example.com')
  const release = Buffer.from(await (await bundle(app.root, true)).arrayBuffer())
  // Hermes bytecode starts with this magic number.
  expect(release.readBigUInt64LE(0)).toBe(0x1f1903c103bc1fc6n)
  expect(release.includes('release build ')).toBe(true)
  expect(release.includes('development build ')).toBe(false)
  expect(release.includes('https://staging.example.com')).toBe(true)
}, 60000)

test('an app without Android widgets gets no widget bundle', async () => {
  const app = await createApp()
  const config = await readAppConfig(app.root)
  await prepareAndroidWidgets(app.root, config, await readWidgetDeclarations(app.widgets), app.widgets)
  // Removing the last widget also removes the entry that an earlier prepare wrote.
  await prepareAndroidWidgets(app.root, config, [], [])
  expect(await (await bundle(app.root, false)).exists()).toBe(false)
})
