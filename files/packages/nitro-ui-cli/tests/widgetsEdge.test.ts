import { afterEach, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { NativeModule } from '../src/nativeModules'
import { bundleWidgets, findWidgetNativeDependencies, writeLinkedWidgetModules } from '../src/widgets'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

function widgetSource(imports: string[]) {
  return `
${imports.join('\n')}
import { defineWidget, Text } from 'nitro-ui-widgets'

export default defineWidget({
  kind: 'test',
  displayName: 'Test',
  description: 'Test',
  families: ['small'],
  placeholder: {},
  timeline() {
    return { entries: [{ date: new Date(), data: {} }] }
  },
  render() {
    return <Text>Test</Text>
  },
})
`.trimStart()
}

async function createApp(imports: string[]) {
  const directory = resolve(import.meta.dir, '../../../apps/widgets-example/.nitro')
  await mkdir(directory, { recursive: true })
  const root = await mkdtemp(join(directory, 'widgets-edge-'))
  roots.push(root)
  await Bun.write(join(root, 'app.json'), '{ "name": "WidgetsTest" }')
  await Bun.write(join(root, 'package.json'), '{ "name": "widgets-test" }')
  const widget = join(root, 'widgets/Test.widget.tsx')
  await Bun.write(widget, widgetSource(imports))
  return { root: root, files: [widget] }
}

async function fakeNative(root: string, extra: Record<string, unknown>): Promise<NativeModule> {
  const directory = join(root, 'node_modules/fake-native')
  await mkdir(directory, { recursive: true })
  await Bun.write(join(directory, 'package.json'), JSON.stringify({ name: 'fake-native', version: '1.0.0', type: 'module', main: 'index.js', ...extra }))
  await Bun.write(join(directory, 'index.js'), 'export const value = 42\n')
  return { directory: directory, name: 'FakeNative', wrapper: 'app-fakenative', namespace: 'fake', androidLibrary: 'FakeNative' } as NativeModule
}

const framework = resolve(import.meta.dir, '..')

test('control: reached native module without the field is linked', async () => {
  const app = await createApp(["import { value } from 'fake-native'", 'console.log(value)'])
  const module = await fakeNative(app.root, {})
  const deps = await findWidgetNativeDependencies({ root: app.root, frameworkDirectory: framework, files: app.files, modules: [module] })
  console.log('EDGE control modules:', deps.modules.map((m) => m.wrapper))
  expect(deps.modules.map((m) => m.wrapper)).toEqual(['app-fakenative'])
})

test('reached native module with "nitroUIAppExtension": true is linked, not rejected', async () => {
  const app = await createApp(["import { value } from 'fake-native'", 'console.log(value)'])
  const module = await fakeNative(app.root, { nitroUIAppExtension: true })
  let error: unknown
  let wrappers: string[] = []
  try {
    const deps = await findWidgetNativeDependencies({ root: app.root, frameworkDirectory: framework, files: app.files, modules: [module] })
    wrappers = deps.modules.map((m) => m.wrapper)
  } catch (caught) {
    error = caught
    console.log('EDGE true-flag error:', String(caught).slice(0, 400))
  }
  expect(error).toBeUndefined()
  expect(wrappers).toEqual(['app-fakenative'])
})

test('bundling still works after a widget drops the fetch import (extra linked module)', async () => {
  const app = await createApp(["import 'nitro-ui-widgets/fetch'"])
  const withFetch = await findWidgetNativeDependencies({ root: app.root, frameworkDirectory: framework, files: app.files, modules: [] })
  await writeLinkedWidgetModules(app.root, withFetch)
  console.log('EDGE linked:', await Bun.file(join(app.root, '.nitro/widgets/linked-modules.json')).text())
  await Bun.write(app.files[0], widgetSource([]))
  const output = join(app.root, 'widgets.js')
  await bundleWidgets({ root: app.root, xcode: false, release: false, output: output })
  const text = await Bun.file(output).text()
  console.log('EDGE bundle has fetch stub:', text.includes("Widgets don't get fetch by default"))
  expect(text.includes("Widgets don't get fetch by default")).toBe(true)
})
