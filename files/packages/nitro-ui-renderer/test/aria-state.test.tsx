import { expect, test } from 'bun:test'
import { FakeView, created, mount } from './listHarness'
const { View } = await import('../src/components/View')
const { Text } = await import('../src/components/Text')

function only(kind: string): FakeView {
  const views = created.filter(view => view.kind === kind)
  expect(views).toHaveLength(1)
  return views[0] as FakeView
}

function recordSets(view: FakeView, key: string): unknown[] {
  const target = view as unknown as Record<string, unknown>
  let value = target[key]
  const sets: unknown[] = []
  Object.defineProperty(view, key, {
    configurable: true,
    get: () => value,
    set: (next: unknown) => { sets.push(next); value = next },
  })
  return sets
}

test('View aria-checked maps true, false, mixed and clears on removal', () => {
  const app = mount()
  app.render(<View aria-checked={true} />)
  const view = only('view')
  expect(view.ariaChecked).toBe('checked')
  app.render(<View aria-checked={false} />)
  expect(view.ariaChecked).toBe('unchecked')
  app.render(<View aria-checked="mixed" />)
  expect(view.ariaChecked).toBe('mixed')
  app.render(<View />)
  expect(view.ariaChecked).toBeUndefined()
  app.unmount()
})

test('View boolean state props set and reset to false on removal', () => {
  const app = mount()
  app.render(<View aria-disabled aria-selected aria-busy aria-expanded={false} />)
  const view = only('view')
  expect([view.ariaDisabled, view.ariaSelected, view.ariaBusy, view.ariaExpanded]).toEqual([true, true, true, false])
  app.render(<View aria-expanded={true} />)
  expect([view.ariaDisabled, view.ariaSelected, view.ariaBusy, view.ariaExpanded]).toEqual([false, false, false, true])
  app.render(<View />)
  expect(view.ariaExpanded).toBeUndefined()
  app.unmount()
})

test('unchanged aria values do not call native again', () => {
  const app = mount()
  app.render(<View aria-checked={true} aria-expanded={false} layout={{ width: 10 }} />)
  const view = only('view')
  const checkedSets = recordSets(view, 'ariaChecked')
  const expandedSets = recordSets(view, 'ariaExpanded')
  app.render(<View aria-checked={true} aria-expanded={false} layout={{ width: 20 }} />)
  expect(checkedSets).toEqual([])
  expect(expandedSets).toEqual([])
  app.render(<View aria-checked={false} aria-expanded={false} layout={{ width: 20 }} />)
  expect(checkedSets).toEqual(['unchecked'])
  expect(expandedSets).toEqual([])
  app.unmount()
})

test('Text receives aria state like the example switch', () => {
  const app = mount()
  app.render(<Text role="switch" aria-label="Abel font" aria-checked={false} aria-expanded={true}>Font</Text>)
  const label = only('text')
  expect(label.role).toBe('switch')
  expect(label.ariaLabel).toBe('Abel font')
  expect(label.ariaChecked).toBe('unchecked')
  expect(label.ariaExpanded).toBe(true)
  app.render(<Text role="switch" aria-label="Abel font" aria-checked={true}>Font</Text>)
  expect(label.ariaChecked).toBe('checked')
  expect(label.ariaExpanded).toBeUndefined()
  app.unmount()
})
