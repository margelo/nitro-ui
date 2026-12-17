import { afterEach, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepareAndroidWidgets } from '../src/androidWidgets'
import { readAppConfig } from '../src/appConfig'
import { findWidgetFiles, readWidgetDeclarations } from '../src/widgets'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

const manifestSource = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:label="Test">
    </application>
</manifest>
`

const params = `parameters: [
    { name: 'goal', title: { en: 'Goal', de: 'Ziel' }, type: 'number', default: 25 },
    { name: 'theme', title: 'Theme', type: 'enum', default: 'b', options: [{ value: 'a', title: { en: 'Alpha', de: 'Alfa' } }, { value: 'b', title: 'Beta' }] },
    { name: 'team', title: 'Team', type: 'dynamic' },
  ],`

function widgetSource(kind: string, families: string[], parameters: string) {
  return `import { defineWidget, Text } from 'nitro-ui-widgets'

export default defineWidget({
  kind: '${kind}',
  displayName: { en: 'Title ${kind}', de: 'Titel' },
  description: 'Desc ${kind}',
  families: ${JSON.stringify(families)},
  ${parameters}
  placeholder: {},
  timeline() {
    return { entries: [{ date: new Date(), data: {} }], refresh: 'never' }
  },
  render() {
    return <Text>x</Text>
  },
})
`
}

async function createApp(scheme: string | undefined) {
  const root = await mkdtemp(join(tmpdir(), 'android-widgets-config-'))
  roots.push(root)
  const app: Record<string, unknown> = { name: 'WidgetsTest', entry: 'index.ts' }
  if (scheme !== undefined) app.scheme = scheme
  await Bun.write(join(root, 'app.json'), JSON.stringify(app))
  await Bun.write(join(root, 'android/app/src/main/AndroidManifest.xml'), manifestSource)
  await Bun.write(join(root, 'widgets/A.widget.tsx'), widgetSource('configurable', ['small'], params))
  await Bun.write(join(root, 'widgets/B.widget.tsx'), widgetSource('ios-only', ['accessoryCircular'], ''))
  await Bun.write(join(root, 'widgets/C.widget.tsx'), widgetSource('plain', ['medium'], ''))
  return root
}

async function prepare(root: string) {
  const config = await readAppConfig(root)
  const files = await findWidgetFiles(root, config.widgets)
  const declarations = await readWidgetDeclarations(files)
  await prepareAndroidWidgets(root, config, declarations, files)
  return files
}

const manifestPath = (root: string) => join(root, 'android/app/src/main/AndroidManifest.xml')
const schemaPath = (root: string, kind: string) => join(root, '.nitro/android/widgets-assets/NitroWidgetSchemas', `${kind}.json`)
const providerPath = (root: string, name: string) => join(root, '.nitro/android/widgets-res/xml', `nitro_widget_${name}.xml`)

test('a parameterized widget gets a configure activity, schema and headless entry', async () => {
  const root = await createApp('myapp')
  const files = await prepare(root)
  expect(files.length).toBe(3)

  const provider = await readFile(providerPath(root, 'configurable'), 'utf8')
  expect(provider).toContain('android:configure="com.margelo.nitro.widgets.NitroWidgetConfigActivity"')
  expect(provider).toContain('android:widgetFeatures="reconfigurable|configuration_optional"')
  const plain = await readFile(providerPath(root, 'plain'), 'utf8')
  expect(plain).not.toContain('android:configure')

  const schema = JSON.parse(await readFile(schemaPath(root, 'configurable'), 'utf8'))
  console.log('SCHEMA', JSON.stringify(schema))
  expect(schema).toEqual({
    kind: 'configurable',
    displayName: 'Title configurable',
    description: 'Desc configurable',
    parameters: [
      { name: 'goal', title: 'Goal', type: 'number', default: 25 },
      { name: 'theme', title: 'Theme', type: 'enum', default: 'b', options: [{ value: 'a', title: 'Alpha' }, { value: 'b', title: 'Beta' }] },
      { name: 'team', title: 'Team', type: 'dynamic' },
    ],
  })
  expect(await Bun.file(schemaPath(root, 'plain')).exists()).toBe(false)

  const manifest = await readFile(manifestPath(root), 'utf8')
  console.log('MANIFEST\n' + manifest)
  expect(manifest.match(/APPWIDGET_CONFIGURE/g)?.length).toBe(1)
  expect(manifest).toContain('<activity android:name="com.margelo.nitro.widgets.NitroWidgetConfigActivity" android:exported="true">')
  expect(manifest).not.toContain('IosOnlyWidgetReceiver')

  const entry = await readFile(join(root, '.nitro/android/widgets.entry.ts'), 'utf8')
  console.log('ENTRY\n' + entry)
  expect(entry).toContain(JSON.stringify(files[0]))
  expect(entry).not.toContain(JSON.stringify(files[1]))
  expect(entry).toContain(JSON.stringify(files[2]))
  expect(entry).toContain('Widgets.register([widget0, widget1], { scheme: "myapp" })')

  // A second prepare leaves the manifest unchanged.
  await prepare(root)
  expect(await readFile(manifestPath(root), 'utf8')).toBe(manifest)
})

test('removing the parameters removes the configure activity and schema', async () => {
  const root = await createApp(undefined)
  await prepare(root)
  expect(await Bun.file(schemaPath(root, 'configurable')).exists()).toBe(true)
  await Bun.write(join(root, 'widgets/A.widget.tsx'), widgetSource('configurable', ['small'], ''))
  await prepare(root)
  const manifest = await readFile(manifestPath(root), 'utf8')
  expect(manifest).not.toContain('NitroWidgetConfigActivity')
  expect(manifest.match(/nitro-ui widgets: generated/g)?.length).toBe(1)
  expect(await Bun.file(schemaPath(root, 'configurable')).exists()).toBe(false)
  expect(await readFile(providerPath(root, 'configurable'), 'utf8')).not.toContain('android:configure')
  const entry = await readFile(join(root, '.nitro/android/widgets.entry.ts'), 'utf8')
  expect(entry).toContain('Widgets.register([widget0, widget1])\n')
})
