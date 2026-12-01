import { describe, expect, test } from 'bun:test'
import { assignSlots, ListLayout, type LayoutItem, type Slot } from '../../src/web/list/ListLayout'

function items(count: number, type = 'row'): LayoutItem[] {
  return Array.from({ length: count }, (_, index) => ({ id: `${type}:${index}`, type: type, fixedSize: undefined }))
}

describe('ListLayout', () => {
  test('uses the estimate for unmeasured rows and measured sizes once known', () => {
    const layout = new ListLayout(50)
    layout.setItems(items(4))
    expect(layout.totalSize).toBe(200)
    expect(layout.measure('row:1', 80)).toBe(30)
    expect(layout.offsetOf(2)).toBe(130)
    expect(layout.totalSize).toBe(230)
    expect(layout.measure('row:1', 80)).toBe(0)
  })

  test('keeps fixed sizes and ignores measurements for them', () => {
    const layout = new ListLayout(50)
    layout.setItems([{ id: 'a', type: 'row', fixedSize: 10 }, { id: 'b', type: 'row', fixedSize: undefined }])
    expect(layout.measure('a', 99)).toBe(0)
    expect(layout.totalSize).toBe(60)
  })

  test('finds rows by offset and computes the visible range with overscan', () => {
    const layout = new ListLayout(10)
    layout.setItems(items(100))
    expect(layout.indexAt(0)).toBe(0)
    expect(layout.indexAt(95)).toBe(9)
    expect(layout.indexAt(10_000)).toBe(99)
    expect(layout.range(100, 50, 0)).toEqual({ start: 10, end: 16 })
    expect(layout.range(100, 50, 20)).toEqual({ start: 8, end: 18 })
    expect(layout.range(990, 50, 0)).toEqual({ start: 99, end: 100 })
  })

  test('forgets measurements of removed rows', () => {
    const layout = new ListLayout(10)
    layout.setItems(items(2))
    layout.measure('row:0', 30)
    layout.setItems(items(1, 'other'))
    expect(layout.isMeasured('row:0')).toBe(false)
  })
})

describe('assignSlots', () => {
  test('keeps slots for rows that stay visible', () => {
    let next = 1
    const first = assignSlots([], items(3), () => next++, 4)
    const kept = assignSlots(first, items(3).slice(1), () => next++, 4)
    expect(kept.find((slot) => slot.itemId === 'row:1')?.id).toBe(first[1]?.id)
    expect(kept.find((slot) => slot.itemId === 'row:2')?.id).toBe(first[2]?.id)
  })

  test('recycles a free slot of the same type before creating one', () => {
    let next = 1
    const slots = assignSlots([], items(2), () => next++, 4)
    const scrolled = assignSlots(slots, [{ id: 'row:5', type: 'row', fixedSize: undefined }], () => next++, 4)
    expect(next).toBe(3)
    expect(scrolled[0]?.itemId).toBe('row:5')
    expect([1, 2]).toContain(scrolled[0]?.id ?? 0)
  })

  test('never reuses a slot across types and pools spare slots up to the limit', () => {
    let next = 1
    const rows = assignSlots([], items(3), () => next++, 1)
    const headers = assignSlots(rows, items(1, 'header'), () => next++, 1)
    const header = headers.find((slot) => slot.itemId === 'header:0')
    expect(header?.id).toBe(4)
    const pooled = headers.filter((slot: Slot) => slot.itemId === undefined)
    expect(pooled.length).toBe(1)
    expect(pooled[0]?.type).toBe('row')
  })
})
