import { test, expect, mock } from 'bun:test'

mock.module('nitro-ui-swiftui', () => ({ createSwiftUITree: () => ({}) }))
const { defineWidget } = await import('../packages/nitro-ui-widgets/src/defineWidget')
const { encodeAction } = await import('../packages/nitro-ui-widgets/src/actions')

test('perform dispatches to the named handler', async () => {
  const calls: unknown[] = []
  const w: any = (defineWidget as any)({
    kind: 'todos', displayName: 'T', description: 'd', families: ['systemSmall'], placeholder: null,
    timeline: () => ({ entries: [] }), render: () => null,
    actions: { complete: async (e: unknown) => { calls.push(e) } },
  })
  await w.perform(encodeAction('complete', 'id1'), true)
  await w.perform(encodeAction('missing', null), undefined)
  console.log('calls:', JSON.stringify(calls))
  expect(calls).toEqual([{ payload: 'id1', value: true }])
})
