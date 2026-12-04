import { createRef, type RefObject } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { Image, Text, View, type ViewDefinitionMap, type ViewRef } from 'nitro-ui-renderer'

export async function prepareMount() {
  const tree = await render(null)
  const rows = Array.from({ length: 256 }, (_, index) => ({
    title: `Mount row ${index}`,
    label: createRef<ViewDefinitionMap['Text']['view']>(),
  }))

  return {
    async run() {
      const children = rows.map((row) => (
        <View key={row.title} layout={{ height: 16 }}>
          <Text ref={row.label}>{row.title}</Text>
        </View>
      ))
      await tree.rerender(<View>{children}</View>)
    },
    verify() {
      for (const row of rows) {
        const label = row.label.current
        if (label === null || label.parent === undefined) throw new Error(`Did not mount ${row.title}`)
        expect(label.text).toBe(row.title)
      }
    },
  }
}

const imageCornerRadius = 8

export async function prepareImageMount() {
  const tree = await render(null)
  const images = Array.from({ length: 256 }, (_, index) => ({
    key: index,
    view: createRef<ViewDefinitionMap['Image']['view']>(),
  }))

  return {
    async run() {
      const children = images.map((image) => (
        <Image key={image.key} ref={image.view} layout={{ width: 16, height: 16 }} style={{ cornerRadius: imageCornerRadius }} />
      ))
      await tree.rerender(<View>{children}</View>)
    },
    verify() {
      for (const image of images) {
        const view = image.view.current
        if (view === null || view.parent === undefined) throw new Error(`Did not mount image ${image.key}`)
        expect(view.cornerRadius).toBe(imageCornerRadius)
      }
    },
  }
}

type UpdateRow = {
  key: number
  view: RefObject<ViewRef | null>
}

const initialStyle = { opacity: 1, background: 0x104060ff }
const updatedStyle = { opacity: 0.5, background: 0x306080ff }

function UpdateRows({ rows, revision }: { rows: UpdateRow[]; revision: number }) {
  const style = revision % 2 === 0 ? initialStyle : updatedStyle
  return (
    <View>
      {rows.map((row) => (
        <View key={row.key} ref={row.view} layout={{ height: 8 }} style={style} />
      ))}
    </View>
  )
}

export async function prepareUpdate() {
  const rows = Array.from({ length: 64 }, (_, index) => ({
    key: index,
    view: createRef<ViewRef>(),
  }))
  const tree = await render(<UpdateRows rows={rows} revision={0} />)
  const mounted = rows.map((row) => {
    const view = row.view.current
    if (view === null) throw new Error(`Missing initial view for row ${row.key}`)
    expect(view.opacity).toBe(initialStyle.opacity)
    expect(view.backgroundColor).toBe(initialStyle.background)
    return { ref: row.view, original: view }
  })

  return {
    async run() {
      for (let revision = 1; revision <= 31; revision++) {
        await tree.rerender(<UpdateRows rows={rows} revision={revision} />)
      }
    },
    verify() {
      for (const { ref, original } of mounted) {
        expect(ref.current).toBe(original)
        expect(original.opacity).toBe(updatedStyle.opacity)
        expect(original.backgroundColor).toBe(updatedStyle.background)
      }
    },
  }
}
