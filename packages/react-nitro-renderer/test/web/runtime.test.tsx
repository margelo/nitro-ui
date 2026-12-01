import './dom'
import { describe, expect, test } from 'bun:test'
import { act, createElement, useEffect } from 'react'
import { Appearance, registerApp, registerView, useColorScheme, useSafeAreaInsets, viewPropsSetters, View } from '../../src/index.web'
import { ViewController as ViewControllerHybrid } from '../../src/hybrids.web'
import { AnimationCurve } from '../../src/specs/Animations/AnimationCurve'
import type { SharedViewProps } from '../../src/types/ViewProps'
import { animateChanges, curveEasing, springEasing } from '../../src/web/animation/Animator'
import { ContainerView } from '../../src/web/hybrids/views'
import { getViewLayoutNode } from '../../src/web/hooks'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

class BadgeView extends ContainerView {
  label = ''
}

interface BadgeProps extends SharedViewProps {
  label?: string
}

declare module '../../src/types/ViewPropsUpdater' {
  interface ViewDefinitionMap {
    TestBadge: { view: BadgeView; props: BadgeProps }
  }
}

const Badge = registerView('TestBadge', () => new BadgeView(), {
  ...viewPropsSetters,
  label: (view, label) => {
    view.label = label ?? ''
  },
})

describe('registerApp and registerView', () => {
  test('mounts the app into #root and applies custom prop setters after commit', async () => {
    const seen: { scheme: string; insets: number }[] = []
    const captured: { badge: BadgeView | null } = { badge: null }
    function App() {
      const scheme = useColorScheme()
      const insets = useSafeAreaInsets()
      useEffect(() => {
        seen.push({ scheme: scheme, insets: insets.top })
      })
      return createElement(View, { layout: { flex: 1 } }, createElement(Badge, {
        label: 'new',
        layout: { width: 20 },
        style: { background: 'red' },
        ref: (view: BadgeView | null) => { captured.badge = view },
      }))
    }
    await act(async () => registerApp(App))
    const root = document.getElementById('root')
    expect(root?.querySelector('.rn-root')).not.toBe(null)
    expect(seen.at(-1)).toEqual({ scheme: 'light', insets: 0 })
    const current = captured.badge
    expect(current === null).toBe(false)
    if (current === null) return
    expect(current.label).toBe('new')
    expect(current.element.getAttribute('data-rn-type')).toBe('TestBadge')
    expect(current.element.style.width).toBe('20px')
    expect(current.backgroundColor).toBe(0xff0000ff)
  })

  test('view controllers expose their root view and key commands', () => {
    const controller = new ViewControllerHybrid()
    let pressed = 0
    document.body.append(controller.view instanceof ContainerView ? controller.view.element : document.createElement('div'))
    const subscription = controller.addOnKeyPressedListener('k', ['command'], () => pressed++)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k' }))
    subscription.remove()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))
    expect(pressed).toBe(1)
  })

  test('layout nodes do not exist on the web', () => {
    expect(() => getViewLayoutNode(new ContainerView())).toThrow('not available on the web')
  })
})

describe('Appearance', () => {
  test('overrides the color scheme and notifies listeners', () => {
    const changes: string[] = []
    const subscription = Appearance.addOnColorSchemeChangedListener((scheme) => changes.push(scheme))
    Appearance.setColorScheme('dark')
    expect(Appearance.getColorScheme()).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    Appearance.setColorScheme('dark')
    Appearance.setColorScheme('auto')
    subscription.remove()
    expect(changes).toEqual(['dark', 'light'])
    expect(document.documentElement.style.colorScheme).toBe('')
  })
})

describe('animation timing', () => {
  test('maps UIKit curves to the matching CSS easings', () => {
    expect(curveEasing(AnimationCurve.Linear)).toBe('linear')
    expect(curveEasing(AnimationCurve.EaseIn)).toBe('ease-in')
    expect(curveEasing(AnimationCurve.EaseOut)).toBe('ease-out')
    expect(curveEasing(AnimationCurve.EaseInOut)).toBe('ease-in-out')
  })

  test('samples springs that settle at the end, overshooting only when underdamped', () => {
    const originalSupports = CSS.supports
    CSS.supports = () => true
    const parse = (easing: string) => easing.slice('linear('.length, -1).split(', ').map(Number)
    const critical = parse(springEasing(1))
    const bouncy = parse(springEasing(0.3))
    CSS.supports = originalSupports
    expect(critical[0]).toBe(0)
    expect(critical.at(-1)).toBe(1)
    expect(Math.max(...critical)).toBeLessThanOrEqual(1)
    expect(Math.max(...bouncy)).toBeGreaterThan(1)
    expect(bouncy.at(-1)).toBe(1)
  })
})

describe('key commands', () => {
  test('match the unmodified key and skip plain keys typed into inputs', () => {
    const controller = new ViewControllerHybrid()
    document.body.append(controller.view instanceof ContainerView ? controller.view.element : document.createElement('div'))
    let option = 0
    let plain = 0
    controller.addOnKeyPressedListener('k', ['alternate'], () => option++)
    controller.addOnKeyPressedListener('j', [], () => plain++)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '˚', code: 'KeyK', altKey: true }))
    const input = document.createElement('input')
    document.body.append(input)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', code: 'KeyJ', bubbles: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', code: 'KeyJ' }))
    input.remove()
    expect(option).toBe(1)
    expect(plain).toBe(1)
  })

  test('follow the keyboard layout, so one press never matches two commands', () => {
    const controller = new ViewControllerHybrid()
    document.body.append(controller.view instanceof ContainerView ? controller.view.element : document.createElement('div'))
    const pressed: string[] = []
    const subscriptions = [
      controller.addOnKeyPressedListener('a', ['command'], () => pressed.push('a')),
      controller.addOnKeyPressedListener('q', ['command'], () => pressed.push('q')),
      controller.addOnKeyPressedListener('c', ['command'], () => pressed.push('c')),
      controller.addOnKeyPressedListener('1', ['command', 'shift'], () => pressed.push('1')),
    ]
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', code: 'KeyQ', metaKey: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'с', code: 'KeyC', metaKey: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '!', code: 'Digit1', metaKey: true, shiftKey: true }))
    for (const subscription of subscriptions) subscription.remove()
    expect(pressed).toEqual(['a', 'c', '1'])
  })

  test('match the number row on AZERTY and the key under Option or a dead key', () => {
    const controller = new ViewControllerHybrid()
    document.body.append(controller.view instanceof ContainerView ? controller.view.element : document.createElement('div'))
    const pressed: string[] = []
    const subscriptions = [
      controller.addOnKeyPressedListener('1', ['control'], () => pressed.push('1')),
      controller.addOnKeyPressedListener('2', ['control'], () => pressed.push('2')),
      controller.addOnKeyPressedListener('e', ['alternate'], () => pressed.push('e')),
      controller.addOnKeyPressedListener('l', ['alternate'], () => pressed.push('l')),
      controller.addOnKeyPressedListener('[', ['command', 'alternate'], () => pressed.push('[')),
    ]
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '&', code: 'Digit1', ctrlKey: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'é', code: 'Digit2', ctrlKey: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Dead', code: 'KeyE', altKey: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '@', code: 'KeyL', altKey: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '“', code: 'BracketLeft', metaKey: true, altKey: true }))
    for (const subscription of subscriptions) subscription.remove()
    expect(pressed).toEqual(['1', '2', 'e', 'l', '['])
  })
})

describe('animations', () => {
  test('animate the height of text when its height limit changes', () => {
    const element = document.createElement('div')
    element.style.setProperty('--rn-max-height', '200px')
    document.body.append(element)
    const keyframes: unknown[] = []
    Reflect.set(element, 'animate', (frames: unknown) => {
      keyframes.push(frames)
      return new EventTarget()
    })
    const original = globalThis.getComputedStyle
    Reflect.set(globalThis, 'getComputedStyle', (target: HTMLElement) => ({
      getPropertyValue: (name: string) => name === 'max-height' ? target.style.getPropertyValue('--rn-max-height') : '',
    }))
    try {
      animateChanges(() => element.style.setProperty('--rn-max-height', '20px'), { duration: 300, easing: 'linear' }, 0, false)
    } finally {
      Reflect.set(globalThis, 'getComputedStyle', original)
      element.remove()
    }
    expect(keyframes).toEqual([[{ maxHeight: '200px' }, { maxHeight: '20px' }]])
  })
})
