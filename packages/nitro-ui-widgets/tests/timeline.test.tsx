/** @jsxImportSource nitro-ui-widgets */
import { expect, mock, spyOn, test } from 'bun:test'
import { Column, DateText, defineWidget, Text, type Timeline, type Widget, type WidgetContext } from 'nitro-ui-widgets'
import { savedEntries, saveTimeline } from '../src/savedTimeline'
import { Widgets, type WidgetTimelineEntry } from '../src/specs/WidgetProvider.nitro'

mock.module('nitro-ui-core', () => ({ Platform: { OS: 'ios' } }))

const context: WidgetContext = { family: 'small', size: { width: 158, height: 158 }, isPreview: false, configuration: {} }
const date = new Date(1_800_000_000_000)

function widget(kind: string, timeline: () => Timeline<string> | Promise<Timeline<string>>) {
  return defineWidget<string>({
    kind: kind,
    displayName: 'Name',
    description: 'Text',
    families: ['small'],
    placeholder: 'Placeholder',
    timeline: timeline,
    render: (title) => (
      <Column fillWidth fillHeight>
        <Text maxLines={1}>{title}</Text>
        <DateText date={date} format="relative" />
      </Column>
    ),
  })
}

const views = (source: Widget, entries: WidgetTimelineEntry[], live = context) => entries.map((entry) => source.renderEntry(entry.entryId, live))

function withURL(url: string | undefined) {
  return widget('link', () => ({ entries: [{ date: date, data: 'Event', url: url }], refresh: 'never' })).timeline(context)
}

test('each entry is rendered with its date and URL', async () => {
  const later = new Date(date.getTime() + 60_000)
  const source = widget('entries', async () => ({
    entries: [{ date: date, data: 'First', url: 'myapp://events/1' }, { date: later, data: 'Second' }],
    refresh: 'atEnd',
  }))
  const { entries } = await source.timeline(context)
  expect(entries.map((entry) => ({ date: entry.date, url: entry.url, first: source.renderEntry(entry.entryId, context)?.nodes[0] }))).toEqual([
    { date: date.getTime(), url: 'myapp://events/1', first: expect.objectContaining({ text: 'First' }) },
    { date: later.getTime(), url: undefined, first: expect.objectContaining({ text: 'Second' }) },
  ])
})

test('refresh becomes the reload policy', async () => {
  const entries = [{ date: date, data: 'Event' }]
  expect(await widget('policy', () => ({ entries: entries, refresh: 'never' })).timeline(context)).toMatchObject({ reloadPolicy: 'never' })
  expect(await widget('policy', () => ({ entries: entries, refresh: date })).timeline(context)).toMatchObject({ reloadPolicy: 'after', reloadDate: date.getTime() })
})

test.each(['myapp://events/42', 'https://example.com/a?b=c', 'my-app+dev:path'])('%s is accepted as an entry URL', async (url) => {
  const { entries } = await withURL(url)
  expect(entries[0]?.url).toBe(url)
})

test.each(['/events/42', 'events/42', '', '//example.com', '1app://events'])('"%s" is rejected as an entry URL, naming the widget', async (url) => {
  await expect(withURL(url)).rejects.toThrow(`The link timeline has the entry URL "${url}", which has no scheme.`)
})

test('a saved timeline comes back unchanged, including views that fill the space', async () => {
  const source = widget('saved', () => ({ entries: [{ date: date, data: 'Infinity', url: 'myapp://events/1', relevance: { score: 2, duration: 60 } }, { date: date, data: 'No URL' }], refresh: 'never' }))
  const timeline = await source.timeline(context)
  expect(views(source, timeline.entries)[0]?.nodes.at(-1)).toMatchObject({ modifiers: { frame: { maxWidth: Infinity, maxHeight: Infinity } } })
  saveTimeline(source, context, timeline)
  const saved = savedEntries(source, context)
  expect(saved.map(({ entryId, ...entry }) => entry)).toEqual(timeline.entries.map(({ entryId, ...entry }) => entry))
  expect(views(source, saved)).toEqual(views(source, timeline.entries))
})

test('a saved timeline follows light and dark mode', async () => {
  const source = defineWidget<string>({
    kind: 'scheme',
    displayName: 'Name',
    description: 'Text',
    families: ['small'],
    placeholder: '',
    timeline: () => ({ entries: [{ date: date, data: 'Event' }], refresh: 'never' }),
    render: (title, { colorScheme }) => <Text>{`${title} ${colorScheme}`}</Text>,
  })
  saveTimeline(source, context, await source.timeline(context))
  const saved = savedEntries(source, context)
  expect(views(source, saved, { ...context, colorScheme: 'light' })[0]?.nodes[0]).toMatchObject({ text: 'Event light' })
  expect(views(source, saved, { ...context, colorScheme: 'dark' })[0]?.nodes[0]).toMatchObject({ text: 'Event dark' })
})

test('a view that fails to render keeps the last good timeline', async () => {
  let fail = false
  const source = defineWidget<string>({
    kind: 'broken',
    displayName: 'Name',
    description: 'Text',
    families: ['small'],
    placeholder: '',
    timeline: () => ({ entries: [{ date: date, data: 'Good' }], refresh: 'never' }),
    render: (title) => {
      if (fail) throw new Error('No data')
      return <Text>{title}</Text>
    },
  })
  saveTimeline(source, context, await source.timeline(context))
  fail = true
  const timeline = await source.timeline(context)
  expect(() => saveTimeline(source, context, timeline)).toThrow('No data')
  expect(views(source, savedEntries(source, context))[0]?.nodes[0]).toMatchObject({ text: 'Good' })
})

test('timelines are saved for each kind and family, and never from the gallery', async () => {
  const source = widget('kept', () => ({ entries: [{ date: date, data: 'Good' }], refresh: 'never' }))
  const timeline = await source.timeline(context)
  const empty = { ...timeline, entries: [] }
  saveTimeline(source, { ...context, isPreview: true }, timeline)
  expect(savedEntries(source, context)).toEqual([])
  saveTimeline(source, context, timeline)
  saveTimeline(source, context, empty)
  expect(savedEntries(source, context)).toHaveLength(1)
  expect(savedEntries(source, { ...context, family: 'large' })).toEqual([])
  expect(savedEntries({ ...source, kind: 'other' }, context)).toEqual([])
})

test('copies of a widget with different settings keep their own timelines', async () => {
  const red = { ...context, configuration: { team: 'red', size: 'big' } }
  const blue = { ...context, configuration: { team: 'blue', size: 'big' } }
  let title = 'Red'
  const source = widget('team', () => ({ entries: [{ date: date, data: title }], refresh: 'never' }))
  saveTimeline(source, red, await source.timeline(red))
  title = 'Blue'
  saveTimeline(source, blue, await source.timeline(blue))
  expect(views(source, savedEntries(source, { ...context, configuration: { size: 'big', team: 'red' } }))[0]?.nodes[0]).toMatchObject({ text: 'Red' })
  expect(views(source, savedEntries(source, blue))[0]?.nodes[0]).toMatchObject({ text: 'Blue' })
  expect(savedEntries(source, context)).toEqual([])
})

test('a timeline that cannot be saved still reaches the widget', async () => {
  const source = widget('full', () => ({ entries: [{ date: date, data: 'Good' }], refresh: 'never' }))
  const timeline = await source.timeline(context)
  const save = spyOn(Widgets, 'saveTimeline').mockImplementation(() => {
    throw new Error('The disk is full')
  })
  const log = spyOn(console, 'error').mockImplementation(() => {})
  try {
    expect(() => saveTimeline(source, context, timeline)).not.toThrow()
    expect(log).toHaveBeenCalledTimes(1)
  } finally {
    save.mockRestore()
    log.mockRestore()
  }
})

test('a saved timeline with another format is rejected, and replaced by the next one', async () => {
  Widgets.saveTimeline('old', 'small', '[{"date":1,"nodes":"none","root":0}]')
  const source = widget('old', () => ({ entries: [{ date: date, data: 'New' }], refresh: 'never' }))
  expect(() => savedEntries(source, context)).toThrow('The saved old timeline is not valid.')
  saveTimeline(source, context, await source.timeline(context))
  expect(savedEntries(source, context)).toHaveLength(1)
})
