/** @jsxImportSource nitro-ui-widgets */
import { afterEach, expect, mock, test } from 'bun:test'
import { Column, defineWidget, Link, Text, type WidgetContext } from 'nitro-ui-widgets'
import { configureURLScheme } from '../src/urls'

mock.module('nitro-ui-core', () => ({ Platform: { OS: 'ios' } }))

const context: WidgetContext = { family: 'medium', size: { width: 338, height: 158 }, isPreview: false }
const date = new Date(1_800_000_000_000)

afterEach(() => configureURLScheme(undefined))

type N = Record<string, unknown> & { children?: number[] }

function linked(href: string, entryURL?: string) {
  return defineWidget<string>({
    kind: 'linked',
    displayName: 'N',
    description: 'D',
    families: ['medium'],
    placeholder: 'P',
    timeline: () => ({ entries: [{ date: date, data: 'Event', url: entryURL }], refresh: 'never' }),
    render: (title) => (
      <Column>
        <Link url={href}>
          <Text>{title}</Text>
        </Link>
      </Column>
    ),
  }).timeline(context)
}

test('PROBE with a scheme, a Link path becomes an absolute link node whose child precedes it', async () => {
  configureURLScheme('myapp')
  const { entries } = await linked('/events/42', '/events/42')
  const entry = entries[0]!
  expect(entry.url).toBe('myapp://events/42')
  const nodes = entry.view.nodes as unknown as N[]
  console.log('PROBE nodes', JSON.stringify(nodes), 'root', entry.view.root)
  const linkIndex = nodes.findIndex((node) => node.control === 'link')
  expect(linkIndex).toBeGreaterThan(-1)
  const link = nodes[linkIndex]!
  expect(link.url).toBe('myapp://events/42')
  expect(link.children).toHaveLength(1)
  const child = link.children![0]!
  expect(child).toBeLessThan(linkIndex)
  expect(nodes[child]).toMatchObject({ text: 'Event' })
  const column = nodes[entry.view.root as unknown as number]!
  expect(column.children).toContain(linkIndex)
})

test.each([
  ['events/42', 'myapp://events/42'],
  ['//events/42', 'myapp://events/42'],
  ['/events/42?tab=1#top', 'myapp://events/42?tab=1#top'],
  ['https://example.com/a', 'https://example.com/a'],
  ['other://x', 'other://x'],
])('PROBE Link %s becomes %s', async (input, expected) => {
  configureURLScheme('myapp')
  const { entries } = await linked(input, input)
  const nodes = entries[0]!.view.nodes as unknown as N[]
  expect(nodes.find((node) => node.control === 'link')?.url).toBe(expected)
  expect(entries[0]!.url).toBe(expected)
})

test('PROBE without a scheme, a Link path is rejected naming the Link', async () => {
  await expect(linked('/events/42')).rejects.toThrow('A Link has the URL "/events/42", which has no scheme.')
})
