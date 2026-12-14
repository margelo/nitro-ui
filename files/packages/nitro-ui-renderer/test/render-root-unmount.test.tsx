import { expect, test } from 'bun:test'
import { useEffect, useLayoutEffect } from 'react'
import { FakeView, Text } from './listHarness'
const { renderRoot } = await import('../src/renderRoot')

function controllerFor(root: FakeView) {
  const state = { added: 0, removed: 0 }
  const controller = {
    view: root,
    addOnSizeChangedListener(_cb: () => void) {
      state.added += 1
      return { remove: () => { state.removed += 1 } }
    },
  }
  return { controller: controller as any, state }
}

async function settle() {
  for (let i = 0; i < 20; i++) await new Promise(resolve => setTimeout(resolve, 5))
}

function makeProbe(events: string[]) {
  return function Probe() {
    useLayoutEffect(() => {
      events.push('layout-mount')
      return () => { events.push('layout-unmount') }
    }, [])
    useEffect(() => {
      events.push('mount')
      const timer = setInterval(() => events.push('tick'), 1000000)
      return () => { clearInterval(timer); events.push('unmount') }
    }, [])
    return <Text>hello</Text>
  }
}

test('unmount is synchronous: effects cleaned, native children removed, size listener removed', async () => {
  const events: string[] = []
  const Probe = makeProbe(events)
  const root = new FakeView('root')
  const { controller, state } = controllerFor(root)
  const unmount = renderRoot(<Probe />, controller)
  await settle()
  console.log('after mount events=' + JSON.stringify(events) + ' rootChildren=' + root.children.length)
  expect(events).toEqual(['layout-mount', 'mount'])
  expect(root.children.length).toBeGreaterThan(0)
  unmount()
  console.log('sync after unmount events=' + JSON.stringify(events) + ' rootChildren=' + root.children.length + ' removed=' + state.removed)
  expect(root.children.length).toBe(0)
  expect(state.removed).toBe(1)
  expect(events).toContain('layout-unmount')
  expect(events).toContain('unmount')
  await settle()
  expect(events).toEqual(['layout-mount', 'mount', 'layout-unmount', 'unmount'])
})

test('unmount twice does not throw and does not rerun cleanups', async () => {
  const events: string[] = []
  const Probe = makeProbe(events)
  const root = new FakeView('root')
  const { controller, state } = controllerFor(root)
  const unmount = renderRoot(<Probe />, controller)
  await settle()
  unmount()
  let error: unknown
  try { unmount() } catch (e) { error = e }
  await settle()
  console.log('double unmount error=' + String(error) + ' events=' + JSON.stringify(events) + ' removed=' + state.removed)
  expect(error).toBeUndefined()
  expect(events).toEqual(['layout-mount', 'mount', 'layout-unmount', 'unmount'])
})

test('unmount before the first commit leaves nothing mounted', async () => {
  const events: string[] = []
  const Probe = makeProbe(events)
  const root = new FakeView('root')
  const { controller } = controllerFor(root)
  const unmount = renderRoot(<Probe />, controller)
  unmount()
  await settle()
  console.log('early unmount events=' + JSON.stringify(events) + ' rootChildren=' + root.children.length)
  expect(root.children.length).toBe(0)
  const mounts = events.filter(e => e === 'mount').length
  const unmounts = events.filter(e => e === 'unmount').length
  expect(mounts).toBe(unmounts)
})
