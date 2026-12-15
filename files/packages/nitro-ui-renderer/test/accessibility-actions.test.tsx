import { expect, test } from 'bun:test'
import { Text, created, mount } from './listHarness'

function track(view: any, key: string): unknown[] {
  let value = view[key]
  const writes: unknown[] = []
  Object.defineProperty(view, key, {
    configurable: true,
    get: () => value,
    set: (next) => { writes.push(next); value = next },
  })
  return writes
}

test('View: inline actions/handler do not call native; latest handler runs; cleared on removal and deletion', async () => {
  const { View } = await import('../src/components/View')
  const app = mount()
  const received: string[] = []
  function render(label: string, tag: string | undefined) {
    app.render(
      <View
        accessible
        accessibilityActions={[{ name: 'increment' }, { name: 'reset', label: label }]}
        onAccessibilityAction={tag === undefined ? undefined : (event) => { received.push(`${tag}:${event.actionName}`) }}
      />,
    )
  }
  render('Reset', 'a')
  const view: any = created.find(candidate => candidate.kind === 'view')
  expect(view).toBeDefined()
  expect(view.accessibilityActions).toEqual([{ name: 'increment', label: undefined }, { name: 'reset', label: 'Reset' }])
  expect(typeof view.onAccessibilityAction).toBe('function')
  const actionWrites = track(view, 'accessibilityActions')
  const handlerWrites = track(view, 'onAccessibilityAction')
  view.onAccessibilityAction('increment')
  expect(received).toEqual(['a:increment'])

  render('Reset', 'b')
  expect(actionWrites.length).toBe(0)
  expect(handlerWrites.length).toBe(0)
  view.onAccessibilityAction('reset')
  expect(received).toEqual(['a:increment', 'b:reset'])

  render('Reset all', 'c')
  expect(actionWrites).toEqual([[{ name: 'increment', label: undefined }, { name: 'reset', label: 'Reset all' }]])
  expect(handlerWrites.length).toBe(0)

  render('Reset all', undefined)
  expect(handlerWrites).toEqual([undefined])

  render('Reset all', 'd')
  expect(handlerWrites.length).toBe(2)
  expect(typeof view.onAccessibilityAction).toBe('function')
  view.onAccessibilityAction('increment')
  expect(received).toEqual(['a:increment', 'b:reset', 'd:increment'])

  app.unmount()
  expect(handlerWrites.length).toBe(3)
  expect(handlerWrites[2]).toBeUndefined()
  expect(view.onAccessibilityAction).toBeUndefined()
  console.log('VIEW_CASE handlerWrites=' + handlerWrites.length + ' actionWrites=' + actionWrites.length + ' received=' + JSON.stringify(received))
})

test('View without a handler gets no onAccessibilityAction write on deletion', async () => {
  const { View } = await import('../src/components/View')
  const app = mount()
  app.render(<View accessible accessibilityActions={[{ name: 'increment' }]} />)
  const view: any = created.find(candidate => candidate.kind === 'view')
  const handlerWrites = track(view, 'onAccessibilityAction')
  app.unmount()
  expect(handlerWrites).toEqual([])
})

test('Text accepts actions and clears its handler on deletion', () => {
  const app = mount()
  const received: string[] = []
  function render() {
    app.render(<Text accessibilityActions={[{ name: 'decrement' }]} onAccessibilityAction={(event) => { received.push(event.actionName) }}>Duration</Text>)
  }
  render()
  const label: any = created.find(candidate => candidate.kind === 'text')
  expect(label.accessibilityActions).toEqual([{ name: 'decrement', label: undefined }])
  const handlerWrites = track(label, 'onAccessibilityAction')
  render()
  expect(handlerWrites.length).toBe(0)
  label.onAccessibilityAction('decrement')
  expect(received).toEqual(['decrement'])
  app.unmount()
  expect(handlerWrites).toEqual([undefined])
})
