/** @jsxImportSource nitro-ui-widgets */
import { expect, mock, test } from 'bun:test'
import { Button, Column, defineWidget, Text, Toggle, Widgets as PublicWidgets, type WidgetContext } from 'nitro-ui-widgets'
import { decodeAction, decodeActionEvent, encodeAction } from '../src/actions'
import { Widgets } from '../src/specs/WidgetProvider.nitro'

mock.module('nitro-ui-core', () => ({ Platform: { OS: 'ios' } }))

const context: WidgetContext = { family: 'small', size: { width: 158, height: 158 }, isPreview: false, configuration: {} }
const date = new Date(1_800_000_000_000)

type Calls = Array<{ name: string; payload: unknown; value: boolean | undefined }>

function widget(calls: Calls, data: { payload?: unknown; isOn: boolean }) {
  return defineWidget<{ payload?: unknown; isOn: boolean }>({
    kind: 'todos',
    displayName: 'Todos',
    description: 'Todos',
    families: ['small'],
    placeholder: data,
    actions: {
      complete: ({ payload, value }) => { calls.push({ name: 'complete', payload, value }) },
      refresh: async ({ payload, value }) => { calls.push({ name: 'refresh', payload, value }) },
    },
    timeline: () => ({ entries: [{ date, data }], refresh: 'never' }),
    render: (d) => (
      <Column>
        <Toggle action="complete" payload={d.payload} isOn={d.isOn}><Text>Todo</Text></Toggle>
        <Button action="refresh" payload={d.payload}><Text>Refresh</Text></Button>
      </Column>
    ),
  })
}

async function controls(w: ReturnType<typeof widget>) {
  const { entries } = await w.timeline(context)
  const nodes = entries[0]!.view.nodes as any[]
  return { button: nodes.find((n) => n.control === 'button'), toggle: nodes.find((n) => n.control === 'toggle') }
}

test('button and toggle nodes carry the encoded action and isOn', async () => {
  const { button, toggle } = await controls(widget([], { payload: 'todo-1', isOn: true }))
  console.log('BUTTON_NODE', JSON.stringify(button))
  console.log('TOGGLE_NODE', JSON.stringify(toggle))
  expect(decodeAction(button.action)).toEqual({ name: 'refresh', payload: 'todo-1' })
  expect(decodeAction(toggle.action)).toEqual({ name: 'complete', payload: 'todo-1' })
  expect(toggle.isOn).toBe(true)
  expect(button.children.length).toBeGreaterThan(0)
})

test('perform routes to the named handler with payload and value', async () => {
  const calls: Calls = []
  const w = widget(calls, { payload: { id: 7 }, isOn: false })
  const { button, toggle } = await controls(w)
  await w.perform(toggle.action, true)
  await w.perform(button.action, undefined)
  expect(calls).toEqual([
    { name: 'complete', payload: { id: 7 }, value: true },
    { name: 'refresh', payload: { id: 7 }, value: undefined },
  ])
})

test.each([0, false, '', null, undefined])('payload %p survives the round trip', async (payload) => {
  const calls: Calls = []
  const w = widget(calls, { payload, isOn: false })
  const { button } = await controls(w)
  await w.perform(button.action, undefined)
  // null and undefined both become undefined.
  expect(calls[0]?.payload).toEqual(payload === null ? undefined : payload)
})

test('an action without a handler resolves', async () => {
  const w = widget([], { isOn: false })
  await expect(w.perform(encodeAction('missing', 1), undefined)).resolves.toBeUndefined()
})

test('an oversized payload fails rendering, naming the action', async () => {
  const w = widget([], { payload: 'x'.repeat(5000), isOn: false })
  await expect(w.timeline(context)).rejects.toThrow('The payload of the complete action is')
})

test('decodeActionEvent reads the record the extension writes', () => {
  const action = encodeAction('complete', 'todo-1')
  expect(decodeActionEvent(JSON.stringify({ kind: 'todos', action, value: true }))).toEqual({ kind: 'todos', name: 'complete', payload: 'todo-1', value: true })
  expect(decodeActionEvent(JSON.stringify({ kind: 'todos', action, value: null }))).toEqual({ kind: 'todos', name: 'complete', payload: 'todo-1', value: undefined })
  expect(decodeActionEvent('not json')).toBeUndefined()
  expect(decodeActionEvent(JSON.stringify({ kind: 'todos', action: '{}' }))).toBeUndefined()
})

test('addActionListener fans out events and unregisters natively when the last listener goes', () => {
  const registrations: Array<((json: string) => void) | undefined> = []
  Object.defineProperty(Widgets, 'setOnAction', { configurable: true, writable: true, value: (l: ((json: string) => void) | undefined) => registrations.push(l) })
  const a: unknown[] = []
  const b: unknown[] = []
  const removeA = PublicWidgets.addActionListener((e) => a.push(e))
  const removeB = PublicWidgets.addActionListener((e) => b.push(e))
  expect(registrations.length).toBe(1)
  const native = registrations[0]!
  native(JSON.stringify({ kind: 'todos', action: encodeAction('refresh', null), value: null }))
  native('garbage')
  expect(a).toEqual([{ kind: 'todos', name: 'refresh', payload: undefined, value: undefined }])
  expect(b).toEqual(a)
  removeA()
  expect(registrations.length).toBe(1)
  removeB()
  expect(registrations).toHaveLength(2)
  expect(registrations[1]).toBeUndefined()
  const removeC = PublicWidgets.addActionListener(() => {})
  expect(registrations).toHaveLength(3)
  expect(typeof registrations[2]).toBe('function')
  removeC()
  removeC()
  expect(registrations).toHaveLength(4)
})
