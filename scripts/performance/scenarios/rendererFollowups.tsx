import { createRef } from 'react'
import { expect, render, waitFor } from 'nitro-ui-harness'
import { Image, List, ListDataSource, Text, type ListItem, type ListRenderers, type ViewDefinitionMap } from 'nitro-ui-renderer'
import { ImageFactory, ImageLoader, type ImageView } from 'nitro-ui-renderer/hybrids'

function frame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => { resolve() }))
}

type Rows = { row: string }
type Label = ViewDefinitionMap['Text']['view']

function row(key: string, data: string): ListItem<Rows> {
  return { type: 'row', key: key, data: data, height: 24 }
}

// Retain the first row and change its payload. None of the other IDs survive.
export async function prepareListPrefix() {
  const first = createRef<Label>()
  const final = createRef<Label>()
  function rows(revision: number) {
    return Array.from({ length: 1024 }, (_, index) => {
      const key = index === 0 ? 'header' : `${revision}-${index}`
      return row(key, `Row ${index} v${revision}`)
    })
  }
  const renderers: ListRenderers<Rows> = {
    row: ({ item, index }) => (
      <Text ref={index === 0 ? first : item.key === '8-1' ? final : undefined}>{item.data}</Text>
    ),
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
        await frame()
        await frame()
        if (first.current?.text !== update[0]?.data) await waitFor(() => expect(first.current?.text).toBe(update[0]?.data))
        observed.push(first.current?.text)
      }
    },
    async verify() {
      expect(observed).toEqual(updates.map((rows) => rows[0]?.data))
      await waitFor(() => {
        expect(first.current?.text).toBe('Row 0 v8')
        expect(final.current?.text).toBe('Row 1 v8')
        expect(final.current?.parent?.getFrame().height).toBe(24)
      })
    },
  }
}

export async function prepareListEdit() {
  const first = createRef<Label>()
  const second = createRef<Label>()
  const source = new ListDataSource<Rows>()
  const renderers: ListRenderers<Rows> = {
    row: ({ item, index }) => (
      <Text ref={index === 0 ? first : index === 1 ? second : undefined}>{item.data}</Text>
    ),
  }
  source.replaceData(Array.from({ length: 4096 }, (_, index) => row(String(index), `Row ${index}`)))
  await render(<List dataSource={source} renderers={renderers} estimatedItemSize={24} />)
  await waitFor(() => expect(second.current?.text).toBe('Row 1'))
  await frame()
  const updates = Array.from({ length: 8 }, (_, index) => row('0', `Revision ${index}`))
  const observed: (string | undefined)[] = []
  return {
    async run() {
      for (const update of updates) {
        source.updateItem(0, update)
        await frame()
        await frame()
        if (first.current?.text !== update.data) await waitFor(() => expect(first.current?.text).toBe(update.data))
        observed.push(first.current?.text)
      }
    },
    async verify() {
      expect(observed).toEqual(updates.map((row) => row.data))
      await waitFor(() => {
        expect(first.current?.text).toBe('Revision 7')
        expect(second.current?.text).toBe('Row 1')
        expect(first.current?.parent?.getFrame().height).toBe(24)
      })
      // A size change must still reach the native list after payload-only edits.
      source.updateItem(0, { ...row('0', 'Resized'), height: 48 })
      await waitFor(() => {
        expect(first.current?.text).toBe('Resized')
        expect(first.current?.parent?.getFrame().height).toBe(48)
      })
    },
  }
}

export async function prepareListFirstBind() {
  const source = new ListDataSource<Rows>()
  const first = createRef<Label>()
  const last = createRef<Label>()
  const renderers: ListRenderers<Rows> = {
    row: ({ item, index }) => (
      <Text ref={index === 0 ? first : index === 31 ? last : undefined}>{item.data}</Text>
    ),
  }
  source.replaceData(Array.from({ length: 32 }, (_, index) => ({
    ...row(String(index), `Row ${index}`), height: 12,
  })))
  const tree = await render(null)
  const list = <List layout={{ height: 420, flex: 0 }} dataSource={source} renderers={renderers} estimatedItemSize={12} />
  return {
    async run() {
      await tree.rerender(list)
      // First layout is posted on Android. Include the synchronous cell requests in the window.
      await frame()
      await frame()
    },
    async verify() {
      await waitFor(() => {
        expect(first.current?.text).toBe('Row 0')
        expect(last.current?.text).toBe('Row 31')
        expect(last.current?.parent?.getFrame().height).toBe(12)
      })
    },
  }
}

// Cover scales the square source to the same width throughout the height animation.
export async function prepareImageResize(verifyNative: (edge: number) => Promise<void>) {
  const bitmap = ImageFactory.createBlankImage(1024, 1024, false, { r: 1, g: 0, b: 0 })
  const bytes = bitmap.toEncodedImageData('png').buffer
  let loads = 0
  const loader = new ImageLoader(async () => {
    loads += 1
    return bytes
  })
  const ref = createRef<ImageView>()
  function image(height: number) {
    return <Image ref={ref} image={loader} resizeMode="cover" layout={{ width: 128, height: height }} />
  }
  const tree = await render(image(64))
  await verifyNative(128)
  const initial = ref.current
  if (initial === null) throw new Error('Missing mounted thumbnail')
  const updates = Array.from({ length: 24 }, (_, index) => image(65 + index))
  return {
    async run() {
      for (const update of updates) {
        await tree.rerender(update)
        await frame()
      }
      await frame()
    },
    async verify() {
      expect(initial.getFrame().height).toBe(88)
      expect(ref.current).toBe(initial)
      expect(loads).toBe(1)
      await verifyNative(128)
      // Height now controls cover. Keeping the original thumbnail must fail.
      await tree.rerender(image(192))
      await verifyNative(192)
      await tree.rerender(<Image ref={ref} image={loader} resizeMode="contain" layout={{ width: 128, height: 64 }} />)
      await verifyNative(64)
      expect(loads).toBe(1)
    },
  }
}
