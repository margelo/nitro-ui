/** @jsxImportSource nitro-ui-widgets */
import { expect, mock, test } from 'bun:test'
import { defineWidget, Text, type WidgetContext } from 'nitro-ui-widgets'

mock.module('nitro-ui-core', () => ({ Platform: { OS: 'ios' } }))

const base: WidgetContext = { family: 'small', size: { width: 158, height: 158 }, isPreview: false, configuration: {} }

const params = [
  { name: 'days', type: 'enumArray', title: 'Days', options: [{ value: 'mon', title: 'Mon' }, { value: 'tue', title: 'Tue' }], default: ['tue'] },
  { name: 'when', type: 'date', title: 'When', default: '2026-05-01T00:00:00Z' },
  { name: 'link', type: 'url', title: 'Link' },
] as const

async function run(context: WidgetContext) {
  let seen: any
  const widget = defineWidget<string, typeof params>({
    kind: 'pr', displayName: 'PR', description: 'PR', families: ['small'],
    parameters: params,
    placeholder: 'p',
    timeline(ctx) {
      seen = ctx
      return { entries: [{ date: new Date(0), data: 'x', relevance: { score: 0.5, duration: 30 } }], refresh: 'never' }
    },
    render: (d) => <Text>{d}</Text>,
  })
  const timeline = await widget.timeline(context)
  return { seen, timeline }
}

test('enumArray parses JSON from Swift, drops unknown values, falls back to default', async () => {
  expect((await run({ ...base, configuration: { days: '["mon","zzz"]' } })).seen.configuration.days).toEqual(['mon'])
  expect((await run(base)).seen.configuration.days).toEqual(['tue'])
  expect((await run({ ...base, configuration: { days: '[]' } })).seen.configuration.days).toEqual([])
  expect((await run({ ...base, configuration: { days: 'mon' } })).seen.configuration.days).toEqual(['tue'])
})

test('date parses the ISO8601DateFormatter format and falls back to default', async () => {
  const a = (await run({ ...base, configuration: { when: '2026-01-02T03:04:05Z' } })).seen.configuration.when
  expect(a).toBeInstanceOf(Date)
  expect(a.getTime()).toBe(Date.UTC(2026, 0, 2, 3, 4, 5))
  const b = (await run(base)).seen.configuration.when
  expect(b.getTime()).toBe(Date.UTC(2026, 4, 1))
})

test('url passes through as string', async () => {
  expect((await run({ ...base, configuration: { link: 'https://example.com/a' } })).seen.configuration.link).toBe('https://example.com/a')
  expect((await run(base)).seen.configuration.link).toBeUndefined()
})

test('colorScheme, locale and relevance pass through', async () => {
  const { seen, timeline } = await run({ ...base, colorScheme: 'dark', locale: 'en_US' })
  expect(seen.colorScheme).toBe('dark')
  expect(seen.locale).toBe('en_US')
  expect(timeline.entries[0]?.relevance).toEqual({ score: 0.5, duration: 30 })
})
