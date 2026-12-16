import { expect, mock, test } from 'bun:test'

const calls: { name: string; options: unknown }[] = []
let nextImage = 1
mock.module('../src/specs/Image/ImageFactory.nitro', () => ({
  ImageFactory: {
    loadFromSymbol(name: string, options?: unknown) {
      calls.push({ name: name, options: options })
      if (name === 'missing.symbol') throw new Error(`No Image with the symbol name "${name}" found!`)
      return { kind: 'symbol-image', id: nextImage++, name: name, options: options }
    },
  },
}))
let makeImageView: () => object = () => { throw new Error('harness not loaded') }
mock.module('../src/specs/Image/ImageView.nitro', () => ({
  ImageView: class { constructor() { return makeImageView() } },
}))

const harness = await import('./listHarness')
makeImageView = () => new harness.FakeView('image')
const { Image } = await import('../src/components/Image/Image')
const { loadSymbolImage, isSameSymbol } = await import('../src/components/Image/SymbolSource')
const { createNitroRenderer } = await import('../src/NitroRendererHostConfig')

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function imageViews(): any[] { return harness.created.filter(view => view.kind === 'image') }
function callsFor(name: string) { return calls.filter(call => call.name === name) }

test('an inline literal for the same symbol loads once and keeps the view image', () => {
  const app = harness.mount()
  // @ts-ignore name typing
  app.render(<Image image={{ sfSymbol: 'star', weight: 'bold' }} />)
  const [view] = imageViews()
  const first = view.image
  expect(callsFor('star')).toEqual([{ name: 'star', options: { weight: 'bold', scale: undefined } }])
  expect(first?.name).toBe('star')
  for (let i = 0; i < 3; i++) {
    // @ts-ignore name typing
    app.render(<Image image={{ sfSymbol: 'star', weight: 'bold' }} />)
  }
  expect(callsFor('star')).toHaveLength(1)
  expect(view.image).toBe(first)
  app.unmount()
})

test('changing weight loads a new image and switching back reuses the cached one', () => {
  const app = harness.mount()
  // @ts-ignore
  app.render(<Image image={{ sfSymbol: 'bell' }} />)
  const [view] = imageViews()
  const plain = view.image
  // @ts-ignore
  app.render(<Image image={{ sfSymbol: 'bell', weight: 'black' }} />)
  const black = view.image
  expect(black).not.toBe(plain)
  expect(black.options).toEqual({ weight: 'black', scale: undefined })
  // @ts-ignore
  app.render(<Image image={{ sfSymbol: 'bell', weight: undefined }} />)
  expect(view.image).toBe(plain)
  // @ts-ignore
  app.render(<Image image={{ sfSymbol: 'bell', scale: 'large' }} />)
  expect(view.image.options).toEqual({ weight: undefined, scale: 'large' })
  expect(callsFor('bell')).toHaveLength(3)
  app.unmount()
})

test('two views showing the same symbol share one native image', () => {
  const app = harness.mount()
  // @ts-ignore
  app.render(<><Image key="a" image={{ sfSymbol: 'tray', scale: 'small' }} /><Image key="b" image={{ sfSymbol: 'tray', scale: 'small' }} /></>)
  const views = imageViews()
  expect(views).toHaveLength(2)
  expect(views[0].image).toBe(views[1].image)
  expect(callsFor('tray')).toHaveLength(1)
  app.unmount()
})

test('switching between a symbol, a native image and no image', () => {
  const app = harness.mount()
  // @ts-ignore
  app.render(<Image image={{ sfSymbol: 'folder' }} />)
  const [view] = imageViews()
  const folder = view.image
  const native = { kind: 'native-image', width: 4, height: 4 }
  // @ts-ignore
  app.render(<Image image={native} />)
  expect(view.image).toBe(native)
  // @ts-ignore
  app.render(<Image image={{ sfSymbol: 'folder' }} />)
  expect(view.image).toBe(folder)
  expect(callsFor('folder')).toHaveLength(1)
  // @ts-ignore
  app.render(<Image image={undefined} />)
  expect(view.image).toBeUndefined()
  // @ts-ignore
  app.render(<Image image={{ sfSymbol: 'folder' }} />)
  expect(view.image).toBe(folder)
  app.unmount()
})

test('isSameSymbol and loadSymbolImage edge cases', () => {
  // @ts-ignore
  expect(isSameSymbol({ sfSymbol: 'star' }, { sfSymbol: 'star', weight: undefined })).toBe(true)
  // @ts-ignore
  expect(isSameSymbol({ sfSymbol: 'star' }, { sfSymbol: 'star', weight: 'regular' })).toBe(false)
  // @ts-ignore
  expect(isSameSymbol({ sfSymbol: 'star' }, { materialSymbol: 'star' })).toBe(false)
  expect(isSameSymbol({ materialSymbol: 'star' }, { materialSymbol: 'star' })).toBe(true)
  expect(() => loadSymbolImage({ materialSymbol: 'home' })).toThrow(/Material Symbols are not supported yet/)
  // @ts-ignore
  expect(() => loadSymbolImage({ sfSymbol: 'missing.symbol' })).toThrow(/missing.symbol/)
  // @ts-ignore
  expect(() => loadSymbolImage({ sfSymbol: 'missing.symbol' })).toThrow(/missing.symbol/)
  expect(callsFor('missing.symbol')).toHaveLength(2)
})

test('a materialSymbol source surfaces an error while rendering', () => {
  const root = new harness.FakeView('root')
  const nitroRenderer = createNitroRenderer(root)
  const reconciler = nitroRenderer.reconciler
  const errors: unknown[] = []
  const record = (error: unknown) => { errors.push(error) }
  const fiber = reconciler.createContainer({ rootView: root }, 1, null, false, false, 'test', record, record, record, () => {}, null)
  let thrown: unknown
  try {
    reconciler.updateContainerSync(<Image image={{ materialSymbol: 'home' }} />, fiber, null, null)
    reconciler.flushSyncWork()
  } catch (error) {
    thrown = error
  }
  const all = [thrown, ...errors].filter(e => e !== undefined).map(e => String(e instanceof Error ? e.message : e))
  console.log('materialSymbol render errors:', JSON.stringify(all))
  expect(all.some(message => /Material Symbols are not supported yet/.test(message))).toBe(true)
  expect(imageViews().every(view => view.image === undefined)).toBe(true)
})
