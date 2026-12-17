import { afterEach, expect, test } from 'bun:test'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepareAndroidWidgets } from '../src/androidWidgets'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function prepare(declarations: any[]) {
  const root = await mkdtemp(join(tmpdir(), 'nitro-preview-'))
  roots.push(root)
  const config = { widgets: 'widgets', android: { project: 'android' }, scheme: undefined } as any
  await prepareAndroidWidgets(root, config, declarations)
  const res = join(root, '.nitro/android/widgets-res')
  return {
    res,
    layout: (name: string) => readFile(join(res, 'layout', `${name}_preview.xml`), 'utf8'),
    provider: (name: string) => readFile(join(res, 'xml', `${name}.xml`), 'utf8'),
  }
}

function bg(xml: string) {
  return /android:background="([^"]*)"/.exec(xml)?.[1]
}

const base = { displayName: 'Name', description: 'Desc', families: ['small'] }

test('6-digit background is kept and provider references preview', async () => {
  const out = await prepare([{ ...base, kind: 'agenda', background: '#112233' }])
  expect(bg(await out.layout('nitro_widget_agenda'))).toBe('#112233')
  expect(await out.provider('nitro_widget_agenda')).toContain('android:previewLayout="@layout/nitro_widget_agenda_preview"')
  expect(await out.layout('nitro_widget_agenda')).toContain('@string/nitro_widget_agenda_label')
})

test('#RRGGBBAA becomes #AARRGGBB', async () => {
  const out = await prepare([{ ...base, kind: 'alpha', background: '#FF000080' }])
  expect(bg(await out.layout('nitro_widget_alpha'))).toBe('#80FF0000')
})

test('semantic background falls back to first hex gradient color', async () => {
  const out = await prepare([{ ...base, kind: 'grad', background: 'accent', backgroundGradient: { colors: ['#ABCDEF', '#000000'] } }])
  expect(bg(await out.layout('nitro_widget_grad'))).toBe('#ABCDEF')
})

test('no usable hex falls back to default', async () => {
  const out = await prepare([
    { ...base, kind: 'none' },
    { ...base, kind: 'sem', background: 'surface', backgroundGradient: { colors: ['primaryContainer'] } },
    { ...base, kind: 'short', background: '#FFF' },
  ])
  expect(bg(await out.layout('nitro_widget_none'))).toBe('#1C2434')
  expect(bg(await out.layout('nitro_widget_sem'))).toBe('#1C2434')
  expect(bg(await out.layout('nitro_widget_short'))).toBe('#1C2434')
})

test('kind with punctuation uses sanitized resource name; iOS-only kinds get no preview', async () => {
  const out = await prepare([
    { ...base, kind: 'Next-Event.v2' },
    { ...base, kind: 'lock', families: ['accessoryInline'] },
  ])
  const files = (await readdir(join(out.res, 'layout'))).sort()
  expect(files).toEqual(['nitro_widget_next_event_v2_preview.xml'])
  expect(await out.provider('nitro_widget_next_event_v2')).toContain('@layout/nitro_widget_next_event_v2_preview')
})
