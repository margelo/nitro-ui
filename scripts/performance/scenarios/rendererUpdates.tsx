import { createRef } from 'react'
import { expect, render, waitFor } from 'nitro-ui-harness'
import { Image, List, ListDataSource, Text, type ListItem, type ListRenderers, type ViewDefinitionMap } from 'nitro-ui-renderer'
import { ImageFactory, ImageLoader, type ImageView } from 'nitro-ui-renderer/hybrids'

function frame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => { resolve() }))
}

type Rows = { row: { text: string, version: number } }

// Changing keys exercises the disjoint Android diff. Keeping keys forces a content rebind of every visible cell.
export async function prepareListReplacement(disjoint: boolean) {
  function rows(version: number): ListItem<Rows>[] {
    const prefix = disjoint ? version : 0
    return Array.from({ length: 1024 }, (_, index) => ({
      type: 'row', key: `${prefix}-${index}`, height: 24, data: { text: `Row ${index} v${version}`, version: version },
    }))
  }
  const refs = Array.from({ length: 9 }, () => createRef<ViewDefinitionMap['Text']['view']>())
  const first = refs[0]
  const final = refs[8]
  if (first === undefined || final === undefined) throw new Error('Missing row ref')
  const renderers: ListRenderers<Rows> = {
    row: ({ index, item }) => {
      const ref = refs[item.data.version]
      return <Text ref={index === 0 ? ref : undefined}>{item.data.text}</Text>
    },
  }
  const source = new ListDataSource<Rows>()
  source.replaceData(rows(0))
  await render(<List dataSource={source} renderers={renderers} estimatedItemSize={24} />)
  await waitFor(() => expect(first.current?.text).toBe('Row 0 v0'))
  const updates = Array.from({ length: 8 }, (_, index) => rows(index + 1))
  const observed: (string | undefined)[] = []
  return {
    async run() {
      for (const update of updates) {
        source.replaceData(update)
        // Android posts the snapshot to the main looper. Allow a traversal before the next update.
        await frame()
        await frame()
        const ref = refs[observed.length + 1]
        if (ref?.current == null) await waitFor(() => expect(ref?.current?.text).toBe(update[0]?.data.text))
        observed.push(ref?.current?.text)
      }
    },
    async verify() {
      expect(observed).toEqual(updates.map((rows) => rows[0]?.data.text))
      await waitFor(() => {
        expect(final.current?.text).toBe('Row 0 v8')
        expect(final.current?.parent?.getFrame().height).toBe(24)
      })
    },
  }
}

// A thumbnail and an original-resolution consumer share one encoded source.
export async function prepareImageSizes(verifyNative: (edge: number) => Promise<void>) {
  const bitmap = ImageFactory.createBlankImage(512, 512, false, { r: 1, g: 0, b: 0 })
  const bytes = bitmap.toEncodedImageData('png').buffer
  let loads = 0
  const loader = new ImageLoader(async () => {
    loads += 1
    return bytes
  })
  const ref = createRef<ImageView>()
  await render(<Image ref={ref} image={loader} layout={{ width: 32, height: 32 }} />)
  const view = ref.current
  if (view === null) throw new Error('Missing thumbnail')
  await verifyNative(32)
  let original = await loader.loadImage()
  return {
    async run() {
      for (let pass = 0; pass < 16; pass++) {
        loader.requestImage(view)
        await frame()
        original = await loader.loadImage()
      }
    },
    async verify() {
      // Clear the last drawable so a dropped request cannot pass with stale pixels.
      loader.dropImage(view)
      loader.requestImage(view)
      await verifyNative(32)
      expect(loads).toBe(1)
      expect(original.width).toBe(512)
      expect(view.getFrame().width).toBe(32)
    },
  }
}
