import { beforeAll, expect, test } from 'bun:test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { readAppConfig } from '../src/appConfig'
import { prepareAndroidWidgets } from '../src/androidWidgets'
import { findWidgetFiles, readWidgetDeclarations } from '../src/widgets'

const root = resolve(import.meta.dir, '../../../apps/widgets-example')
const manifestPath = join(root, 'android/app/src/main/AndroidManifest.xml')
const out = join(root, '.nitro/android')

beforeAll(async () => {
  await mkdir(join(root, 'android/app/src/main'), { recursive: true })
  await writeFile(manifestPath, `<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n  <application>\n  </application>\n</manifest>\n`)
})

test('prepareAndroidWidgets writes schema, configure attrs, manifest activity and headless bundle', async () => {
  const config = await readAppConfig(root)
  const files = await findWidgetFiles(root, config.widgets)
  const declarations = await readWidgetDeclarations(files)
  console.log('FILES', files.map((f) => f.split('/').pop()).join(','))
  await prepareAndroidWidgets(root, config, declarations, files)
  // Second run must be idempotent for the manifest block.
  await prepareAndroidWidgets(root, config, declarations, files)

  const schemaPath = join(out, 'widgets-assets/NitroWidgetSchemas/week.json')
  const schema = JSON.parse(await readFile(schemaPath, 'utf8'))
  console.log('SCHEMA', JSON.stringify(schema))
  expect(schema.kind).toBe('week')
  expect(schema.displayName).toBe('Focus week')
  expect(schema.parameters.map((p: { name: string }) => p.name)).toEqual(['goal', 'theme'])
  expect(schema.parameters[0]).toMatchObject({ type: 'number', default: 25, title: 'Weekly goal (hours)' })
  expect(schema.parameters[1]).toMatchObject({ type: 'enum', default: 'indigo', title: 'Colors' })
  expect(schema.parameters[1].options).toEqual([
    { value: 'indigo', title: 'Indigo' },
    { value: 'forest', title: 'Forest' },
    { value: 'sunset', title: 'Sunset' },
  ])
  expect(await Bun.file(join(out, 'widgets-assets/NitroWidgetSchemas/agenda.json')).exists()).toBe(false)

  const weekXml = await readFile(join(out, 'widgets-res/xml/nitro_widget_week.xml'), 'utf8')
  const agendaXml = await readFile(join(out, 'widgets-res/xml/nitro_widget_agenda.xml'), 'utf8')
  expect(weekXml).toContain('android:configure="com.margelo.nitro.widgets.NitroWidgetConfigActivity"')
  expect(weekXml).toContain('android:widgetFeatures="reconfigurable|configuration_optional"')
  expect(agendaXml).not.toContain('android:configure')

  const manifest = await readFile(manifestPath, 'utf8')
  console.log('MANIFEST\n' + manifest)
  expect(manifest.split('APPWIDGET_CONFIGURE').length - 1).toBe(1)
  expect(manifest.split('nitro-ui widgets: generated').length - 1).toBe(1)
  expect(manifest).toContain('com.margelo.nitroui.widgets.WeekWidgetReceiver')
  expect(manifest).not.toContain('Inlineonly')

  const entry = await readFile(join(out, 'widgets.entry.ts'), 'utf8')
  console.log('ENTRY\n' + entry)
  expect(entry).toContain('Agenda.widget.tsx')
  expect(entry).toContain('Week.widget.tsx')
  expect(entry).not.toContain('AaaInline.widget.tsx')
  expect(entry).toContain('"nitrowidgets"')

  const bundlePath = join(out, 'widgets-assets/NitroWidgetBundle/widgets.js')
  const bundled = await readFile(bundlePath, 'utf8')
  console.log('BUNDLE_BYTES', bundled.length)
  expect(bundled).toMatch(/kind:\s*["']week["']/)
  expect(bundled).toMatch(/kind:\s*["']agenda["']/)
  expect(bundled).not.toContain('INLINE_ONLY_MARKER')
}, 300000)
