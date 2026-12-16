import { test, expect } from 'bun:test'
import { encodeAction, decodeAction, decodeActionEvent } from '../packages/nitro-ui-widgets/src/actions'

// Mirrors WidgetActionEvents.record in HybridWidgets.swift: {kind, action, value|null}
function recorded(kind: string, action: string, value: boolean | null) {
  return JSON.stringify({ kind, action, value })
}

test('button event round trip', () => {
  const ev = decodeActionEvent(recorded('agenda', encodeAction('nextFocus', undefined), null))
  console.log('button:', JSON.stringify(ev))
  expect(ev).toEqual({ kind: 'agenda', name: 'nextFocus', payload: undefined, value: undefined })
})

test('toggle event round trip with object payload', () => {
  const ev = decodeActionEvent(recorded('todos', encodeAction('complete', { id: 'a"b', n: 0 }), true))
  console.log('toggle:', JSON.stringify(ev))
  expect(ev).toEqual({ kind: 'todos', name: 'complete', payload: { id: 'a"b', n: 0 }, value: true })
})

test('falsy payloads survive', () => {
  expect(decodeAction(encodeAction('x', 0)).payload).toBe(0)
  expect(decodeAction(encodeAction('x', false)).payload).toBe(false)
  expect(decodeAction(encodeAction('x', '')).payload).toBe('')
})

test('oversized payload throws, malformed events are dropped', () => {
  expect(() => encodeAction('x', 'a'.repeat(5000))).toThrow()
  expect(decodeActionEvent('not json')).toBeUndefined()
  expect(decodeActionEvent(JSON.stringify({ kind: 'k', action: 'not json' }))).toBeUndefined()
})
