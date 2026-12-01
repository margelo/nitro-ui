import './dom'
import { expect, test } from 'bun:test'
import { ViewController } from '../../src/hybrids.web'
import { ContainerView } from '../../src/web/hybrids/views'

test('key commands under Option use the layout character, not the US key', async () => {
  const layout = new Map([['KeyQ', 'a'], ['KeyA', 'q'], ['KeyC', 'с'], ['Semicolon', 'm']])
  Reflect.set(navigator, 'keyboard', { getLayoutMap: async () => layout })
  const controller = new ViewController()
  document.body.append(controller.view instanceof ContainerView ? controller.view.element : document.createElement('div'))
  const pressed: string[] = []
  const subscriptions = [
    controller.addOnKeyPressedListener('a', ['alternate'], () => pressed.push('a')),
    controller.addOnKeyPressedListener('q', ['alternate'], () => pressed.push('q')),
    controller.addOnKeyPressedListener('c', ['command'], () => pressed.push('c')),
    controller.addOnKeyPressedListener('m', ['alternate'], () => pressed.push('m')),
  ]
  await Promise.resolve()
  await Promise.resolve()
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'æ', code: 'KeyQ', altKey: true }))
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'с', code: 'KeyC', metaKey: true }))
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'µ', code: 'Semicolon', altKey: true }))
  for (const subscription of subscriptions) subscription.remove()
  expect(pressed).toEqual(['a', 'c', 'm'])
})
