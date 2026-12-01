/** One row as the layout sees it: identity, recycling pool, and an optional fixed size along the scroll axis. */
export interface LayoutItem {
  readonly id: string
  readonly type: string
  readonly fixedSize: number | undefined
}

/** Item offsets along the scroll axis, from measured sizes and an estimate for unmeasured rows. */
export class ListLayout {
  readonly #measured = new Map<string, number>()
  #items: readonly LayoutItem[] = []
  #byId = new Map<string, LayoutItem>()
  #offsets = new Float64Array(1)
  #dirty = true
  #estimate: number

  constructor(estimate: number) {
    this.#estimate = estimate
  }

  set estimate(value: number) {
    if (value === this.#estimate) return
    this.#estimate = value
    this.#dirty = true
  }

  get items(): readonly LayoutItem[] {
    return this.#items
  }

  setItems(items: readonly LayoutItem[]): void {
    this.#items = items
    this.#byId = new Map(items.map((item) => [item.id, item]))
    for (const id of this.#measured.keys()) {
      if (this.#byId.has(id) === false) this.#measured.delete(id)
    }
    this.#dirty = true
  }

  sizeOf(item: LayoutItem): number {
    return item.fixedSize ?? this.#measured.get(item.id) ?? this.#estimate
  }

  isMeasured(id: string): boolean {
    return this.#measured.has(id)
  }

  /** Records a measured size. Returns the change in size, or 0 when unchanged. */
  measure(id: string, size: number): number {
    const item = this.#byId.get(id)
    const previous = item === undefined ? this.#measured.get(id) ?? this.#estimate : this.sizeOf(item)
    if (item?.fixedSize !== undefined) return 0
    if (this.#measured.get(id) === size) return 0
    this.#measured.set(id, size)
    this.#dirty = true
    return size - previous
  }

  #compute(): Float64Array {
    if (this.#dirty === false) return this.#offsets
    const items = this.#items
    const offsets = new Float64Array(items.length + 1)
    let offset = 0
    for (const [index, item] of items.entries()) {
      offsets[index] = offset
      offset += this.sizeOf(item)
    }
    offsets[items.length] = offset
    this.#offsets = offsets
    this.#dirty = false
    return offsets
  }

  offsetOf(index: number): number {
    return this.#compute()[index] ?? 0
  }

  get totalSize(): number {
    const offsets = this.#compute()
    return offsets[offsets.length - 1] ?? 0
  }

  /** The index of the row containing an offset, clamped to the rows. */
  indexAt(offset: number): number {
    const offsets = this.#compute()
    const count = this.#items.length
    if (count === 0) return 0
    let low = 0
    let high = count - 1
    while (low < high) {
      const middle = (low + high + 1) >> 1
      if ((offsets[middle] ?? 0) <= offset) low = middle
      else high = middle - 1
    }
    return low
  }

  /** The half-open range of rows intersecting the viewport extended by `overscan` on both sides. */
  range(scrollOffset: number, viewportSize: number, overscan: number): { start: number; end: number } {
    const count = this.#items.length
    if (count === 0) return { start: 0, end: 0 }
    const start = this.indexAt(Math.max(0, scrollOffset - overscan))
    const endOffset = scrollOffset + viewportSize + overscan
    let end = this.indexAt(endOffset) + 1
    end = Math.min(count, Math.max(end, start + 1))
    return { start: start, end: end }
  }
}

/** A mounted cell container that keeps its React state while showing different rows of one type. */
export interface Slot {
  readonly id: number
  readonly type: string
  itemId: string | undefined
}

/**
 * Assigns visible rows to slots. Rows keep their slot while visible; new rows reuse a free slot of the same type,
 * so their components update instead of remounting. Unused slots stay pooled up to `poolLimit` per type.
 */
export function assignSlots(slots: readonly Slot[], visible: readonly LayoutItem[], createId: () => number, poolLimit: number): Slot[] {
  const visibleIds = new Set(visible.map((item) => item.id))
  const byItem = new Map<string, Slot>()
  const free = new Map<string, Slot[]>()
  for (const slot of slots) {
    if (slot.itemId !== undefined && visibleIds.has(slot.itemId) && byItem.has(slot.itemId) === false) {
      byItem.set(slot.itemId, slot)
    } else {
      const pool = free.get(slot.type) ?? []
      pool.push(slot)
      free.set(slot.type, pool)
    }
  }
  const result: Slot[] = []
  for (const item of visible) {
    const existing = byItem.get(item.id)
    if (existing !== undefined) {
      result.push(existing)
      continue
    }
    const reused = free.get(item.type)?.shift()
    if (reused !== undefined) {
      reused.itemId = item.id
      result.push(reused)
    } else {
      result.push({ id: createId(), type: item.type, itemId: item.id })
    }
  }
  for (const pool of free.values()) {
    for (const slot of pool.slice(0, poolLimit)) {
      slot.itemId = undefined
      result.push(slot)
    }
  }
  return result
}
