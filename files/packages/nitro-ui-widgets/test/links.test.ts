import { expect, mock, test } from 'bun:test'

Object.defineProperty(globalThis, '__DEV__', { value: true, configurable: true })

class FakeTree {
  nodes: unknown[]
  root: number
  constructor(nodes: unknown[], root: number) { this.nodes = nodes; this.root = root }
}
const providers: any[] = []
class FakeProvider {
  kind: string
  constructor(kind: string, _timeline: unknown, _placeholder: unknown) { this.kind = kind; providers.push(this) }
}
mock.module('nitro-core', () => ({
  NitroModules: { getHybridClass: (name: string) => (name.endsWith('SwiftUITree') ? FakeTree : FakeProvider) },
  iOS: () => () => {},
  Android: () => () => {},
}))
mock.module('nitro-ui-core', () => ({ Platform: { OS: 'ios', select: (v: any) => v.ios } }))
mock.module('nitro-ui-runtime/headless', () => ({}))

const { absoluteURL, configureURLScheme } = await import('../src/urls')
const { Column, Link, Row, Text } = await import('../src/components')
const { flattenTree } = await import('nitro-ui-swiftui')
const { defineWidget } = await import('../src/defineWidget')
const { registerWidgets } = await import('../src/registerWidgets')

test('paths need a scheme; absolute URLs pass through', () => {
  configureURLScheme(undefined)
  expect(() => absoluteURL('/events/42', 'A Link')).toThrow('has no scheme')
  expect(absoluteURL('https://example.com/a', 'A Link')).toBe('https://example.com/a')
  configureURLScheme('myapp')
  expect(absoluteURL('/events/42', 'A Link')).toBe('myapp://events/42')
  expect(absoluteURL('events/42', 'A Link')).toBe('myapp://events/42')
  expect(absoluteURL('other://x', 'A Link')).toBe('other://x')
  console.log('EDGE', JSON.stringify(['?q=1', '//host/p', '', 'localhost:3000/x'].map((u) => absoluteURL(u, 'A Link'))))
})

test('Link becomes a control node whose children precede it', () => {
  configureURLScheme('myapp')
  const element = Column({ children: [Link({ url: '/events/A%20B', children: Row({ children: [Text({ children: 'A' })] }) }), Text({ children: 'B' })] })
  const { nodes, root } = flattenTree(element as any)
  const linkIndex = nodes.findIndex((n: any) => n.control === 'link')
  expect(linkIndex).toBeGreaterThanOrEqual(0)
  const link: any = nodes[linkIndex]
  expect(link.url).toBe('myapp://events/A%20B')
  expect(link.children.length).toBe(1)
  expect(link.children[0]).toBeLessThan(linkIndex)
  expect((nodes[link.children[0]] as any).axis).toBe('horizontal')
  expect((nodes[root] as any).children).toContain(linkIndex)
  nodes.forEach((n: any, i: number) => {
    if ('children' in n) for (const c of n.children) expect(c).toBeLessThan(i)
  })
})

const widget = defineWidget<{ id: string }>({
  kind: 'Agenda',
  displayName: 'Agenda',
  description: 'd',
  families: ['medium'],
  placeholder: { id: '0' },
  timeline: () => ({ entries: [{ date: new Date(1000), data: { id: '1' }, url: '/events/1' }, { date: new Date(2000), data: { id: '2' } }], refresh: 'atEnd' }),
  render: (data) => Link({ url: `/events/${data.id}`, children: Text({ children: data.id }) }),
})

test('timeline entry paths become absolute with the scheme', async () => {
  configureURLScheme('myapp')
  const timeline: any = await widget.timeline({ family: 'medium', size: { width: 1, height: 1 }, isPreview: false })
  expect(timeline.entries[0].url).toBe('myapp://events/1')
  expect(timeline.entries[1].url).toBeUndefined()
  expect(timeline.entries[0].view).toBeInstanceOf(FakeTree)
})

test('registerWidgets sets the scheme, and clears it without one', async () => {
  registerWidgets([widget], { scheme: 'other' })
  expect(providers.length).toBeGreaterThan(0)
  expect(absoluteURL('/x', 't')).toBe('other://x')
  const timeline: any = await widget.timeline({ family: 'medium', size: { width: 1, height: 1 }, isPreview: false })
  expect(timeline.entries[0].url).toBe('other://events/1')
  registerWidgets([widget])
  expect(() => absoluteURL('/x', 't')).toThrow('has no scheme')
})
