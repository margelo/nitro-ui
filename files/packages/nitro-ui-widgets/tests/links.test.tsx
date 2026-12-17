/** @jsxImportSource nitro-ui-widgets */
import { afterEach, expect, mock, test } from 'bun:test'
import { Column, defineWidget, Link, Row, Text, type WidgetContext } from 'nitro-ui-widgets'
import { configureURLScheme } from '../src/urls'

mock.module('nitro-ui-core', () => ({ Platform: { OS: 'ios' } }))
afterEach(() => configureURLScheme(undefined))

const context: WidgetContext = { family: 'small', size: { width: 158, height: 158 }, isPreview: false }
const date = new Date(1_800_000_000_000)

function timeline(url: string | undefined, linkURL: string) {
  return defineWidget<string>({
    kind: 'links',
    displayName: 'Links',
    description: 'Links',
    families: ['small'],
    placeholder: 'p',
    timeline: () => ({ entries: [{ date: date, data: 'Standup', url: url }], refresh: 'never' }),
    render: (title) => (
      <Column>
        <Link url={linkURL}>
          <Row>
            <Text>{title}</Text>
            <Text>9:00</Text>
          </Row>
        </Link>
        <Link url="other://second"><Text>Second</Text></Link>
      </Column>
    ),
  }).timeline(context)
}

test('paths become scheme URLs for entries and links', async () => {
  configureURLScheme('nitrowidgets')
  const { entries } = await timeline('/events/Standup', '/events/Standup%20A')
  const entry = entries[0]!
  expect(entry.url).toBe('nitrowidgets://events/Standup')
  const nodes = entry.view.nodes as any[]
  console.log('NODES', JSON.stringify(nodes.map((n) => ({ control: n.control, url: n.url, text: n.text, axis: n.axis, children: n.children }))), 'root', entry.view.root)
  const links = nodes.filter((n) => n.control === 'link')
  expect(links.map((n) => n.url)).toEqual(['nitrowidgets://events/Standup%20A', 'other://second'])
  nodes.forEach((node, index) => {
    for (const child of node.children ?? []) expect(child).toBeLessThan(index)
  })
  const first = links[0]
  expect(first.children).toHaveLength(1)
  expect(nodes[first.children[0]]).toMatchObject({ axis: 'horizontal' })
  expect(nodes[entry.view.root as number]).toMatchObject({ axis: 'vertical' })
})

test('relative path without leading slash also works', async () => {
  configureURLScheme('myapp')
  const { entries } = await timeline('events/42', 'events/43')
  expect(entries[0]!.url).toBe('myapp://events/42')
})

test('absolute URLs are unchanged when a scheme is set', async () => {
  configureURLScheme('myapp')
  const { entries } = await timeline('https://example.com/a?b=c', 'other://x')
  expect(entries[0]!.url).toBe('https://example.com/a?b=c')
})

test('without a scheme, a Link path throws', async () => {
  await expect(timeline('myapp://ok', '/events/1')).rejects.toThrow('A Link has the URL "/events/1", which has no scheme.')
})

test('without a scheme, an entry path throws', async () => {
  await expect(timeline('/events/1', 'x://y')).rejects.toThrow('The links timeline has the entry URL "/events/1", which has no scheme.')
})

test('edge inputs with a scheme (printed)', async () => {
  configureURLScheme('myapp')
  for (const url of ['', '/', '//example.com/a', '1app://events', '?q=1', '#frag']) {
    try {
      const { entries } = await timeline(url, 'x://y')
      console.log('EDGE', JSON.stringify(url), '->', JSON.stringify(entries[0]!.url))
    } catch (error) {
      console.log('EDGE', JSON.stringify(url), 'throws', String(error))
    }
  }
})
