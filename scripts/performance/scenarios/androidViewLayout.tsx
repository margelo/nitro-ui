import { createRef } from 'react'
import { expect, render, waitFor } from 'nitro-ui-harness'
import { AnimationCurve, Text, View, type ViewDefinitionMap, type ViewRef } from 'nitro-ui-renderer'
import { readFrame } from './readFrame'

type TextRef = ViewDefinitionMap['Text']['view']

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

export async function prepareAndroidViewLayout() {
  const rows = Array.from({ length: 48 }, (_, index) => ({
    title: `Layout row ${index}`,
    box: createRef<ViewRef>(),
    label: createRef<TextRef>(),
  }))
  await render(
    <View>
      {rows.map((row) => (
        <View key={row.title} ref={row.box} layout={{ width: 144, height: 16 }}>
          <Text ref={row.label} layout={{ height: 16, paddingHorizontal: 2 }}>{row.title}</Text>
        </View>
      ))}
    </View>,
  )
  await nextFrame()
  const mounted = rows.map((row) => {
    const box = row.box.current
    const label = row.label.current
    if (box === null || label === null || label.parent === undefined) {
      throw new Error(`Missing native views for ${row.title}`)
    }
    const boxFrame = readFrame(box)
    const labelFrame = readFrame(label)
    expect(boxFrame.width).toBe(144)
    expect(boxFrame.height).toBe(16)
    expect(labelFrame.height).toBe(16)
    return { row: row, box: box, boxFrame: boxFrame, label: label, labelFrame: labelFrame }
  })

  return {
    run() {
      for (let pass = 0; pass < 32; pass++) {
        for (const { box, boxFrame, label, labelFrame } of mounted) {
          box.setFrame(boxFrame)
          label.setFrame(labelFrame)
        }
      }
    },
    async verify() {
      await nextFrame()
      await nextFrame()
      for (const { row, box, boxFrame, label, labelFrame } of mounted) {
        expect(row.box.current).toBe(box)
        expect(row.label.current).toBe(label)
        expect(label.text).toBe(row.title)
        const currentBoxFrame = readFrame(box)
        const currentLabelFrame = readFrame(label)
        expect(currentBoxFrame).toEqual(boxFrame)
        expect(currentLabelFrame).toEqual(labelFrame)
      }
      const first = mounted[0]
      if (first === undefined) throw new Error('Missing layout animation target')
      const width = first.boxFrame.width + 16
      const frame = { ...first.boxFrame, width: width }
      const animator = first.box.animate(0, AnimationCurve.Linear, () => {
        first.box.setFrame(frame)
      })
      animator.startAnimation()
      await waitFor(() => {
        const actual = readFrame(first.box)
        expect(actual.width).toBe(width)
        expect(actual.height).toBe(first.boxFrame.height)
      })
      animator.stopAnimation()
    },
  }
}
