import { expect, mock, test } from 'bun:test'
import { FakeView } from './listHarness'

class FakeLabel extends FakeView { constructor() { super('text') } }
class FakeScroll extends FakeView { constructor() { super('scroll') } }
class FakeImageView extends FakeView {
  constructor() { super('image') }
  setDropShadows() {}
  setTintColor() {}
}
mock.module('../src/hybrids', () => ({
  Application: { createView: () => new FakeView('view') },
  Label: FakeLabel,
  ScrollView: FakeScroll,
  ImageView: FakeImageView,
}))
mock.module('../src/specs/Image/ImageView.nitro', () => ({ ImageView: FakeImageView }))
mock.module('../src/specs/Image/ImageFactory.nitro', () => ({ ImageFactory: { loadFromSymbol: () => ({}) } }))

const { viewRegistry, registerView } = await import('../src/ViewRegistry')

test('Text: exported setters are the registered object', async () => {
  const text = await import('../src/components/Text')
  expect(text.textPropSetters).toBeDefined()
  expect(viewRegistry.propSetters.Text).toBe(text.textPropSetters)
  const view: any = { iosRenderer: 'label' }
  text.textPropSetters.children(view, ['a', 'b'] as any)
  expect(view.text).toBe('ab')
  text.textPropSetters.fontSize(view, undefined)
  expect(view.fontSize).toBe(17)
  expect(() => text.textPropSetters.iosRenderer(view, 'core-text' as any)).toThrow(/iosRenderer/)
})

test('ScrollView: exported setters are the registered object with defaults', async () => {
  const scroll = await import('../src/components/ScrollView')
  expect(viewRegistry.propSetters.ScrollView).toBe(scroll.scrollViewPropSetters)
  const view: any = {}
  scroll.scrollViewPropSetters.showsVerticalScrollIndicator(view, undefined)
  scroll.scrollViewPropSetters.showsHorizontalScrollIndicator(view, undefined)
  scroll.scrollViewPropSetters.contentInsetAdjustmentBehavior(view, undefined)
  expect(view.showsVerticalScrollIndicator).toBe(true)
  expect(view.showsHorizontalScrollIndicator).toBe(true)
  expect(view.contentInsetAdjustmentBehavior).toBe('automatic')
})

test('Image: exported setters are the registered object', async () => {
  const image = await import('../src/components/Image/Image')
  expect(viewRegistry.propSetters.Image).toBe(image.imagePropSetters)
  const view: any = {}
  image.imagePropSetters.androidEnableHardwareBitmap(view, true)
  expect(view.androidEnableHardwareBitmap).toBe(true)
  image.imagePropSetters.image(view, undefined, undefined)
  expect(view.image).toBeUndefined()
})

test('custom host built from spread setters registers the newer props', async () => {
  const text = await import('../src/components/Text')
  const image = await import('../src/components/Image/Image')
  ;(registerView as any)('ZZCustomText', () => new FakeLabel(), { ...text.textPropSetters, customTag() {} })
  ;(registerView as any)('ZZCustomImage', () => new FakeImageView(), { ...image.imagePropSetters })
  const reg: any = viewRegistry.propSetters
  expect(reg.ZZCustomText.iosRenderer).toBe(text.textPropSetters.iosRenderer)
  expect(typeof reg.ZZCustomText.customTag).toBe('function')
  expect(reg.ZZCustomImage.androidEnableHardwareBitmap).toBe(image.imagePropSetters.androidEnableHardwareBitmap)
})
