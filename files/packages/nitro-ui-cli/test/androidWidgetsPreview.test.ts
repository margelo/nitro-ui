import { expect, test } from 'bun:test'
import { existsSync, readFileSync, rmSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { prepareAndroidWidgets } from '../src/androidWidgets'

const root = join(process.env.EVIDENCE_DIR ?? '/tmp', 'fixture')
const res = join(root, '.nitro/android/widgets-res')

test('generates preview layouts and wires previewLayout', async () => {
  rmSync(root, { recursive: true, force: true })
  mkdirSync(root, { recursive: true })
  const config = { widgets: 'widgets', scheme: undefined, android: { project: 'android' } } as any
  const declarations = [
    { kind: 'weather.now', displayName: 'Weather & Co', description: { en: 'Now', de: 'Jetzt' }, families: ['small', 'medium'], background: '#11223380' },
    { kind: 'grad', displayName: 'Grad', description: 'g', families: ['large'], backgroundGradient: { colors: ['#AABBCC', '#000000'] } },
    { kind: 'named', displayName: 'Named', description: 'n', families: ['small'], background: 'red' },
    { kind: 'lockonly', displayName: 'Lock', description: 'l', families: ['accessoryCircular'] },
  ] as any
  await prepareAndroidWidgets(root, config, declarations)

  const provider = readFileSync(join(res, 'xml/nitro_widget_weather_now.xml'), 'utf8')
  console.log('PROVIDER previewLayout line:', provider.split('\n').find((l) => l.includes('previewLayout'))?.trim())
  expect(provider).toContain('android:previewLayout="@layout/nitro_widget_weather_now_preview"')

  const bgOf = (n: string) => /android:background="([^"]+)"/.exec(readFileSync(join(res, 'layout', `${n}_preview.xml`), 'utf8'))?.[1]
  const results = {
    weather_now: bgOf('nitro_widget_weather_now'),
    grad: bgOf('nitro_widget_grad'),
    named: bgOf('nitro_widget_named'),
    lockonlyPreviewExists: existsSync(join(res, 'layout', 'nitro_widget_lockonly_preview.xml')),
  }
  console.log('PREVIEW backgrounds:', JSON.stringify(results))
  expect(results.weather_now).toBe('#80112233')
  expect(results.grad).toBe('#AABBCC')
  expect(results.named).toBe('#1C2434')
  expect(results.lockonlyPreviewExists).toBe(false)
  const preview = readFileSync(join(res, 'layout', 'nitro_widget_weather_now_preview.xml'), 'utf8')
  expect(preview).toContain('@string/nitro_widget_weather_now_label')
  expect(preview).toContain('@string/nitro_widget_weather_now_description')
})
