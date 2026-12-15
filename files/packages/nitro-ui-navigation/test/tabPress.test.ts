import { expect, mock, test } from 'bun:test'
import { createElement, useLayoutEffect, type ReactNode } from 'react'

type Listener = (index: number) => void
const instances: FakeTabs[] = []
class FakeTabs {
  selectedIndex = 0
  attached: unknown = undefined
  readonly listeners = new Set<Listener>()
  constructor() { instances.push(this) }
  attachTo(parent: unknown) { this.attached = parent }
  removeFromParent() { this.attached = undefined }
  addOnTabSelectedListener(listener: Listener) {
    this.listeners.add(listener)
    return { remove: () => { this.listeners.delete(listener) } }
  }
  // Simulates the native bar reporting a user selection.
  select(index: number) { for (const l of [...this.listeners]) l(index) }
}

mock.module('../src/specs/NavigationTabs.nitro', () => ({ NavigationTabs: FakeTabs }))
mock.module('../src/NativeTabsHost', () => ({
  NativeTabsHost: (props: { tabs: FakeTabs; selectedIndex: number; children?: ReactNode }) => {
    props.tabs.selectedIndex = props.selectedIndex
    return props.children ?? null
  },
}))
mock.module('../src/StackScreen', () => ({ StackScreen: (props: { children?: ReactNode }) => props.children ?? null }))
mock.module('nitro-ui-renderer', () => ({ useRootContext: () => 'root-controller' }))

const { mount } = await import('../../nitro-ui-renderer/test/listHarness')
const { BaseNavigationContainer, createNavigationContainerRef } = await import('@react-navigation/core')
const { createBottomTabNavigator } = await import('../src/createBottomTabNavigator')

function setup() {
  const events: string[] = []
  const ref: any = createNavigationContainerRef()
  const Tab: any = createBottomTabNavigator()
  function makeScreen(name: string) {
    return function Screen({ navigation }: { navigation: any }) {
      useLayoutEffect(() => navigation.addListener('tabPress', (e: { target?: string }) => {
        events.push(`screen:${name}:${e.target}`)
      }), [navigation])
      return null
    }
  }
  const tree = createElement(BaseNavigationContainer as any, { ref },
    createElement(Tab.Navigator, {
      screenOptions: { lazy: false },
      screenListeners: ({ route }: { route: { name: string; key: string } }) => ({
        tabPress: (e: { target?: string }) => {
          events.push(`listener:${route.name}:targetMatches=${e.target === route.key}:focusedAtEmit=${ref.getCurrentRoute()?.name}`)
        },
      }),
    },
    createElement(Tab.Screen, { name: 'A', component: makeScreen('A') }),
    createElement(Tab.Screen, { name: 'B', component: makeScreen('B') }),
    createElement(Tab.Screen, { name: 'C', component: makeScreen('C') })))
  const app = mount()
  app.render(tree)
  const tabs = instances.at(-1)
  if (tabs === undefined) throw new Error('No tabs were created')
  const keyOf = (name: string) => {
    const route = ref.getRootState().routes.find((r: { name: string }) => r.name === name)
    if (route === undefined) throw new Error(`No route ${name}`)
    return route.key as string
  }
  const press = (index: number) => app.renderer.flushSync(() => tabs.select(index))
  return { app, tabs, events, ref, keyOf, press, index: () => ref.getRootState().index as number }
}

test('pressing an unfocused tab emits tabPress only to that route, then jumps', () => {
  const s = setup()
  expect(s.index()).toBe(0)
  expect(s.tabs.listeners.size).toBe(1)
  s.press(1)
  console.log('press B events:', JSON.stringify(s.events))
  expect(s.index()).toBe(1)
  expect(s.tabs.selectedIndex).toBe(1)
  expect(s.events.filter(e => e.startsWith('listener:B:targetMatches=true'))).toHaveLength(1)
  expect(s.events).toContain(`screen:B:${s.keyOf('B')}`)
  expect(s.events.filter(e => !e.includes(':B:') && !e.startsWith('listener:B'))).toEqual([])
  expect(s.events).toHaveLength(2)
  s.app.unmount()
})

test('reselecting a tab, including the initial tab, emits again', () => {
  const s = setup()
  s.press(0)
  expect(s.index()).toBe(0)
  expect(s.events).toContain(`screen:A:${s.keyOf('A')}`)
  expect(s.events).toHaveLength(2)
  s.press(2)
  s.press(2)
  console.log('reselect events:', JSON.stringify(s.events))
  expect(s.index()).toBe(2)
  expect(s.events.filter(e => e === `screen:C:${s.keyOf('C')}`)).toHaveLength(2)
  expect(s.events).toHaveLength(6)
  s.app.unmount()
})

test('programmatic navigation does not emit tabPress', () => {
  const s = setup()
  s.app.renderer.flushSync(() => s.ref.navigate('C'))
  expect(s.index()).toBe(2)
  expect(s.events).toEqual([])
  s.app.renderer.flushSync(() => s.ref.navigate('B'))
  expect(s.index()).toBe(1)
  expect(s.events).toEqual([])
  s.app.unmount()
})

test('an out-of-range index throws without emitting or changing state', () => {
  const s = setup()
  expect(() => s.tabs.select(3)).toThrow('Missing route for tab 3')
  expect(s.events).toEqual([])
  expect(s.index()).toBe(0)
  s.app.unmount()
})

test('the native listener is removed on unmount', () => {
  const s = setup()
  s.app.unmount()
  expect(s.tabs.listeners.size).toBe(0)
  expect(s.tabs.attached).toBeUndefined()
})
