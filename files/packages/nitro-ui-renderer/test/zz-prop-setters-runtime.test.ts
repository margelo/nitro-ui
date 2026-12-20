import { expect, test } from 'bun:test'
import './listHarness'

const { viewRegistry } = await import('../src/ViewRegistry')
const text = await import('../src/components/Text')
const scroll = await import('../src/components/ScrollView')
const image = await import('../src/components/Image/Image')

test('exported setters are the objects registered for the built-in hosts', () => {
  expect(viewRegistry.propSetters.Text).toBe(text.textPropSetters)
  expect(viewRegistry.propSetters.ScrollView).toBe(scroll.scrollViewPropSetters)
  expect(viewRegistry.propSetters.Image).toBe(image.imagePropSetters)
})

test('exported Text setters behave as before', () => {
  const view: any = { iosRenderer: 'label' }
  text.textPropSetters.children(view, ['a', 'b'] as any)
  expect(view.text).toBe('ab')
  text.textPropSetters.fontSize(view, undefined)
  expect(view.fontSize).toBe(17)
  expect(() => text.textPropSetters.iosRenderer(view, 'textKit' as any)).toThrow(/iosRenderer/)
})

test('exported ScrollView setters default as before', () => {
  const view: any = {}
  scroll.scrollViewPropSetters.showsVerticalScrollIndicator(view, undefined)
  scroll.scrollViewPropSetters.contentInsetAdjustmentBehavior(view, undefined)
  expect(view.showsVerticalScrollIndicator).toBe(true)
  expect(view.contentInsetAdjustmentBehavior).toBe('automatic')
})
